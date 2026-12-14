// As chamadas do Vitest que carregam o módulo real, sem passar por um import. Quem usa é a leitura de vínculos e a G10.
import { walk } from './literals.mjs'

const UTILITIES = ['vi', 'vitest']
const LOADERS = ['importActual', 'importMock']
const MOCKERS = ['mock', 'doMock']

/** A expressão sem conversão de tipo, `!` nem `?.` em volta. */
function bare(node) {
  const wrapped = /^(TS(As|Satisfies|NonNull)Expression|TSTypeAssertion|ChainExpression)$/.test(node?.type)
  return wrapped ? bare(node.expression) : node
}

/** O nome do pacote de um `import()` ou `require()`. */
function loadedPackage(node) {
  if (node?.type === 'ImportExpression') return node.source.value
  return node?.type === 'CallExpression' && node.callee.name === 'require' ? node.arguments[0]?.value : undefined
}

const nameOf = (node, computed) => (computed ? node?.value : (node?.name ?? node?.value))

/** Os nomes que, no arquivo, valem o utilitário do Vitest, o pacote inteiro ou uma das funções dele. */
function vitestNames(parsed) {
  // Sem import, `vi` e `vitest` são os globais.
  const names = new Map(UTILITIES.map((name) => [name, 'utility']))

  /** O que uma expressão entrega: `package`, `utility`, o nome de uma função ou nada. */
  function kindOf(expression) {
    const node = bare(expression)
    if (node?.type === 'Identifier') return names.get(node.name)
    if (node?.type === 'MemberExpression') return memberOf(kindOf(node.object), nameOf(node.property, node.computed))
    if (node?.type === 'AwaitExpression') return kindOf(node.argument)
    return loadedPackage(node) === 'vitest' ? 'package' : undefined
  }

  function memberOf(kind, name) {
    if (kind === 'package' && UTILITIES.includes(name)) return 'utility'
    return kind === 'utility' && [...LOADERS, ...MOCKERS].includes(name) ? name : undefined
  }

  function learn(local, kind) {
    if (kind && local?.type === 'Identifier') names.set(local.name, kind)
  }

  walk(parsed, (node) => {
    if (node.type !== 'ImportDeclaration' || node.source.value !== 'vitest') return
    for (const { type, imported, local } of node.specifiers) {
      learn(local, type === 'ImportNamespaceSpecifier' ? 'package' : memberOf('package', nameOf(imported)))
    }
  })
  // Uma constante pode valer outra, declarada antes ou depois dela no percurso.
  for (let known = -1; known !== names.size; ) {
    known = names.size
    walk(parsed, ({ type, id, init }) => {
      if (type !== 'VariableDeclarator' || !init) return
      const kind = kindOf(init)
      learn(id, kind)
      if (id.type !== 'ObjectPattern') return
      for (const { key, value, computed } of id.properties) learn(value, memberOf(kind, nameOf(key, computed)))
    })
  }
  return kindOf
}

/** Diz se uma expressão é função que recebe parâmetro, escrita no lugar ou declarada no arquivo com um nome. */
function parameterReader(parsed) {
  const declared = new Map()
  walk(parsed, (node) => {
    if (node.type === 'FunctionDeclaration' && node.id) declared.set(node.id.name, node)
    if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier') declared.set(node.id.name, node.init)
  })
  return function takesParameter(expression) {
    const passed = new Set()
    let node = bare(expression)
    while (node?.type === 'Identifier' && !passed.has(node.name)) {
      passed.add(node.name)
      node = bare(declared.get(node.name))
    }
    return node?.params?.length > 0
  }
}

/**
 * Cada chamada que carrega o módulo real, com o nó do caminho dele (`path`). `direct` diz que a própria chamada entrega o
 * módulo. Com `vi.mock(caminho, (importOriginal) => ...)`, quem o entrega é o parâmetro da função.
 */
export function vitestLoads(parsed) {
  const kindOf = vitestNames(parsed)
  const takesParameter = parameterReader(parsed)
  const found = []
  walk(parsed, (node) => {
    if (node.type !== 'CallExpression' || !node.arguments[0]) return
    const [path, factory] = node.arguments
    const kind = kindOf(node.callee)
    const direct = LOADERS.includes(kind)
    if (direct || (MOCKERS.includes(kind) && takesParameter(factory))) found.push({ node, path, direct })
  })
  return found
}
