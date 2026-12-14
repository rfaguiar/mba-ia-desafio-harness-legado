import fs from 'node:fs'
import path from 'node:path'
import { parseSource } from './parse.mjs'
import { SOURCE, STYLE } from './sources.mjs'
import { withoutComments } from './styles.mjs'

const QUOTED = /(['"])((?:(?!\1)[^\n])*)\1/g
const URL_WITHOUT_QUOTES = /url\(\s*([^'")\s]+)\s*\)/g
const COMMENTS = /\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g

/** Percorre a AST. `visit` recebe cada nó e o pai dele. */
export function walk({ ast, visitorKeys }, visit) {
  const stack = [[ast, null]]
  while (stack.length > 0) {
    const [node, parent] = stack.pop()
    visit(node, parent)
    for (const key of visitorKeys[node.type] ?? []) {
      for (const child of [node[key]].flat()) {
        if (child) stack.push([child, node])
      }
    }
  }
}

/** A expressão sem conversão de tipo, `!` nem `?.` em volta. */
export function bare(node) {
  const wrapped = /^(TS(As|Satisfies|NonNull)Expression|TSTypeAssertion|ChainExpression)$/.test(node?.type)
  return wrapped ? bare(node.expression) : node
}

/** `import.meta`. O `new.target` tem o mesmo tipo de nó. */
export const isImportMeta = (node) => node?.type === 'MetaProperty' && node.meta.name === 'import'

const isJoin = (node) => node?.type === 'BinaryExpression' && node.operator === '+'

/** O texto escrito entre aspas ou entre crases sem interpolação. */
export function fixedText(node) {
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis[0].value.cooked
  return node?.type === 'Literal' && typeof node.value === 'string' ? node.value : undefined
}

const variables = new WeakMap()

/** A variável que cada nome do código alcança, respeitado o escopo. */
function variablesOf(parsed) {
  if (!variables.has(parsed)) {
    const references = parsed.scopeManager.scopes.flatMap((scope) => scope.references)
    variables.set(parsed, new Map(references.map(({ identifier, resolved }) => [identifier, resolved])))
  }
  return variables.get(parsed)
}

/** O valor inicial da variável declarada uma vez e nunca reatribuída. */
function initialValue(variable) {
  if (variable?.defs.length !== 1) return undefined
  const { id, init } = variable.defs[0].node
  const writes = variable.references.filter((reference) => reference.isWrite())
  return id?.type === 'Identifier' && writes.length === 1 ? bare(init) : undefined
}

/** A expressão que uma constante do arquivo, ou a propriedade de um objeto dele, guarda. */
function constantValue(node, parsed, seen = new Set()) {
  // Uma constante pode citar a si mesma.
  if (seen.has(node)) return undefined
  seen.add(node)
  if (node.type === 'Identifier') return initialValue(variablesOf(parsed).get(node))
  if (node.type !== 'MemberExpression') return undefined
  let object = bare(node.object)
  while (object && object.type !== 'ObjectExpression') object = constantValue(object, parsed, seen)
  const name = node.computed ? node.property.value : node.property.name
  return bare(object?.properties.find(({ key, computed }) => !computed && (key?.name ?? key?.value) === name)?.value)
}

/**
 * O texto que uma expressão forma, emendado ou não. O que só se conhece em execução vira `*`. Com `parsed`, entra o valor
 * das constantes do arquivo.
 */
export function writtenText(expression, parsed, seen = []) {
  const node = bare(expression)
  const textOf = (part) => writtenText(part, parsed, seen)
  const fixed = fixedText(node)
  if (fixed !== undefined) return fixed
  if (isJoin(node)) return textOf(node.left) + textOf(node.right)
  if (node.type === 'TemplateLiteral') {
    const interpolated = node.expressions.map(textOf)
    return node.quasis.map(({ value }, index) => (value.cooked ?? value.raw) + (interpolated[index] ?? '')).join('')
  }
  const value = parsed && constantValue(node, parsed)
  return value && !seen.includes(value) ? writtenText(value, parsed, [...seen, value]) : '*'
}

/** Os textos escritos num código. O emendado com `+` entra também inteiro, e o que usa constante, também com o valor dela. */
function codeLiterals(parsed, ignored) {
  const found = []
  walk(parsed, (node, parent) => {
    if (ignored.has(node)) return
    const single = (node.type === 'Literal' && typeof node.value === 'string') || node.type === 'TemplateLiteral'
    const whole = isJoin(node) && !isJoin(parent)
    if (!single && !whole) return
    for (const text of new Set([writtenText(node), writtenText(node, parsed)])) {
      // Uma soma de valores não tem texto nenhum.
      if (single || /[^*]/.test(text)) found.push(text)
    }
  })
  return found
}

/**
 * Os textos de um arquivo que podem ser um caminho: de código, folha de estilo, HTML ou JSON. `ignore` recebe o código
 * lido e devolve os nós que ficam de fora.
 */
export function readLiterals(root, file, ignore = () => new Set()) {
  const read = () => fs.readFileSync(path.join(root, file), 'utf8')
  if (SOURCE.test(file)) {
    const parsed = parseSource(read(), file)
    return parsed ? codeLiterals(parsed, ignore(parsed)) : []
  }
  if (!STYLE.test(file) && !/\.(html|json)$/.test(file)) return []
  const text = STYLE.test(file) ? withoutComments(read(), file) : read().replace(COMMENTS, ' ')
  const quoted = [...text.matchAll(QUOTED)].map((match) => match[2])
  const urls = STYLE.test(file) ? [...text.matchAll(URL_WITHOUT_QUOTES)].map((match) => match[1]) : []
  return [...quoted, ...urls]
}

/** O texto com curinga ou com interpolação, fora de um `import.meta.glob`, como expressão regular. */
export function wildcardToRegExp(glob) {
  const parts = glob.split(/(\*\*\/|\*\*|\*|\?|\{[^{}]*\})/)
  const source = parts.map((part) => {
    if (part === '**/') return '(?:.*/)?'
    if (part === '**') return '.*'
    if (part === '*') return '[^/]*'
    if (part === '?') return '[^/]'
    if (part.startsWith('{')) return `(?:${part.slice(1, -1).split(',').map(escapeRegExp).join('|')})`
    return escapeRegExp(part)
  })
  return new RegExp(`^${source.join('')}$`)
}

export function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
