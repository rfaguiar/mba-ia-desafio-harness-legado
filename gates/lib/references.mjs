import fs from 'node:fs'
import path from 'node:path'
import cruiser from '../config/dependency-cruiser.cjs'
import { aliasTargets, EXTENSIONS, findFile } from './aliases.mjs'
import { isIndirectReference, isLoaderMember, requireReferences } from './indirect-require.mjs'
import { globToRegExp, readLiterals, walk, writtenText } from './literals.mjs'
import { parseSource } from './parse.mjs'
import { listFiles, listSources } from './sources.mjs'

const RELATIVE = /^\.\.?(\/|$)|^\//
const GLOB = /[*?{]/
const BUILD = /^(api|web)\/dist\//

/** A origem e os destinos proibidos de cada regra, os mesmos que o dependency-cruiser usa. */
function ruleOf(name) {
  const { from, to } = cruiser.forbidden.find((rule) => rule.name === name)
  const targets = [to.path].flat().map((pattern) => new RegExp(pattern))
  return {
    name,
    applies: (file) => new RegExp(from.path).test(file) && !(from.pathNot && new RegExp(from.pathNot).test(file)),
    forbids: (target) => targets.some((pattern) => pattern.test(target)),
  }
}

/**
 * O que um caminho escrito num código carrega: o arquivo do caminho relativo, o próprio texto quando é o nome de
 * um pacote, e o que o apelido alcança.
 */
function loaded(root, aliases, from, literal) {
  const located = path.posix.join(path.posix.dirname(from), literal)
  // De um caminho com parte só conhecida em execução vale a pasta.
  const direct = RELATIVE.test(literal) ? (findFile(root, located) ?? (literal.includes('*') && located)) : literal
  const aliased = aliasTargets(aliases, from, literal).map((target) => findFile(root, target) ?? target)
  return [direct, ...aliased].filter(Boolean)
}

// Chamadas do Vitest que carregam o módulo real, sem passar por um import.
const VITEST_LOADS = ['importActual', 'importMock']

/** O que um `require()` ou `import()` recebe, ou undefined quando o nó não é um deles. */
function loadArgument({ type, callee, source, arguments: args }) {
  if (type === 'ImportExpression') return source
  return type === 'CallExpression' && callee.name === 'require' ? args[0] : undefined
}

/** O texto que a chamada manda o Vitest carregar, ou undefined. */
function loadedByVitest({ type, callee, arguments: args }) {
  if (type !== 'CallExpression' || callee.object?.name !== 'vi' || !VITEST_LOADS.includes(callee.property.name)) return
  return args[0] && writtenText(args[0])
}

/**
 * O que as regras não veem como import: módulo declarado ou carregado pelo Vitest, tipo global e uso do `require`
 * por outra via. Caminho que não é um texto simples também escapa delas.
 */
function inspect(parsed) {
  const found = { indirect: false, declared: [], express: false }
  const references = new Set(requireReferences(parsed.scopeManager.globalScope))
  walk(parsed, (node, parent) => {
    if (references.has(node)) found.indirect ||= isIndirectReference(node, parent)
    if (isLoaderMember(node) || (node.type === 'Identifier' && node.name === 'createRequire')) found.indirect = true
    if (node.type === 'TSModuleDeclaration' && node.id.type === 'Literal') found.declared.push(node.id.value)
    const argument = loadArgument(node)
    const loaded = argument ? writtenText(argument) : loadedByVitest(node)
    if (loaded) found.declared.push(loaded)
    // O resto do caminho pode estar em outro texto do arquivo, como o de uma constante.
    if (argument && loaded.includes('*')) found.indirect = true
    if (node.type === 'TSQualifiedName' && node.left.name === 'Express') found.express = true
  })
  return found
}

/** Vínculos das camadas da API que não passam por um import: G4, G6 e G7. */
function apiReferences(root, aliases) {
  const rules = ['G4', 'G6', 'G7'].map(ruleOf)
  const files = ['api', 'web'].flatMap((part) => listSources(root, part)).filter((file) => !BUILD.test(file))
  return files.flatMap((file) => {
    const applicable = rules.filter((rule) => rule.applies(file))
    if (applicable.length === 0) return []
    const parsed = parseSource(fs.readFileSync(path.join(root, file), 'utf8'), file)
    if (!parsed) return []
    const { indirect, declared, express } = inspect(parsed)
    const literals = indirect ? [...declared, ...readLiterals(root, file)] : declared
    return applicable.flatMap((rule) => {
      const target = literals.find((literal) => loaded(root, aliases, file, literal).some(rule.forbids))
      const global = express && rule.name === 'G6' ? 'Express (tipo global)' : undefined
      const found = target ?? global
      return found ? [{ rule: rule.name, file, target: found }] : []
    })
  })
}

/** O texto escrito num arquivo do front, direto ou por apelido, alcança algo que existe na API. */
function reachesApi(root, aliases, from, literal, apiFiles) {
  const written = literal.replace(/[?#].*$/, '')
  // Em folha de estilo, HTML e JSON, o caminho sem `./` também é relativo ao arquivo.
  const relative = RELATIVE.test(written) || (!/\.[cm]?[jt]sx?$/.test(from) && written.includes('/'))
  const directory = written.startsWith('/') ? 'web' : path.posix.dirname(from)
  const direct = relative ? [path.posix.join(directory, written)] : []
  const reaches = (target, extensions, exists) => {
    if (GLOB.test(target)) {
      const pattern = globToRegExp(target)
      return apiFiles.some((file) => pattern.test(file))
    }
    return /^api(\/|$)/.test(target) && extensions.some((extension) => exists(path.join(root, target + extension)))
  }
  // Por apelido só vale arquivo: com `baseUrl`, o texto 'api/src' de uma rota seria uma pasta que existe.
  const isFile = (file) => fs.statSync(file, { throwIfNoEntry: false })?.isFile()
  return (
    direct.some((target) => reaches(target, EXTENSIONS, fs.existsSync)) ||
    aliasTargets(aliases, from, literal).some((target) => reaches(target, [...EXTENSIONS, '/index.ts'], isFile))
  )
}

/** O front também carrega arquivo por `import.meta.glob`, `new URL()`, folha de estilo, HTML e apelido: G8. */
function webReferences(root, aliases) {
  const apiFiles = listFiles(root, 'api').filter((file) => !BUILD.test(file))
  const files = listFiles(root, 'web').filter((file) => !BUILD.test(file) && !file.endsWith('/package-lock.json'))
  return files.flatMap((file) => {
    const target = readLiterals(root, file).find((literal) => reachesApi(root, aliases, file, literal, apiFiles))
    return target ? [{ rule: 'G8', file, target }] : []
  })
}

export function checkReferences(root, aliases) {
  const found = [...apiReferences(root, aliases), ...webReferences(root, aliases)]
  return {
    violations: found.map(({ rule, file }) => ({ rule, file })),
    details: found.map(({ rule, file, target }) => `${rule} ${file} -> ${target}`).join('\n'),
  }
}
