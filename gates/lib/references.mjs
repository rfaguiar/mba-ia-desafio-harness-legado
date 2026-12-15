import fs from 'node:fs'
import path from 'node:path'
import cruiser from '../config/dependency-cruiser.cjs'
import { aliasTargets, EXTENSIONS, findFile } from './aliases.mjs'
import { globReads, literalsOutsideGlobs } from './glob-reads.mjs'
import { isIndirectReference, isLoaderMember, requireReferences } from './indirect-require.mjs'
import { readLiterals, walk, wildcardToRegExp, writtenText } from './literals.mjs'
import { parseSource } from './parse.mjs'
import { isBuilt, listFiles, listSources, PARTS, STYLE } from './sources.mjs'
import { findStyle } from './styles.mjs'
import { vitestLoads } from './vitest-loads.mjs'

const RELATIVE = /^\.\.?(\/|$)|^\//
const GLOB = /[*?{]/

/** O caminho casa com `path` e não com `pathNot`, como no dependency-cruiser. Sem `path`, vale todo caminho. */
function matcher({ path, pathNot }) {
  const patterns = [path ?? []].flat().map((pattern) => new RegExp(pattern))
  const excluded = pathNot && new RegExp(pathNot)
  return (file) => (patterns.length === 0 || patterns.some((pattern) => pattern.test(file))) && !excluded?.test(file)
}

/** A origem e os destinos proibidos de cada regra, os mesmos que o dependency-cruiser usa. */
export function ruleOf(name) {
  const { from, to } = cruiser.forbidden.find((rule) => rule.name === name)
  return { name, applies: matcher(from), forbids: matcher(to) }
}

/**
 * O que um caminho escrito num código carrega: o arquivo do caminho relativo, o próprio texto quando é o nome de
 * um pacote, e o que o apelido alcança.
 */
function loaded(root, aliases, from, literal) {
  const located = path.posix.join(path.posix.dirname(from), literal)
  // De um caminho com parte só conhecida em execução vale a pasta.
  const direct = RELATIVE.test(literal) ? (findFile(root, located) ?? (literal.includes('*') && located)) : literal
  return [direct, ...aliasLoaded(root, aliases, from, literal)].filter(Boolean)
}

/** O que um texto carrega só por apelido. */
function aliasLoaded(root, aliases, from, literal) {
  return aliasTargets(aliases, from, literal).map((target) => findFile(root, target) ?? target)
}

/**
 * O texto de um import fixo, que só interessa aqui por apelido: do que leva a um pacote não instalado, o
 * dependency-cruiser só conhece o texto.
 */
function fixedSource({ type, source, argument, expression }) {
  if (/^(Import|ExportNamed|ExportAll)Declaration$/.test(type)) return source?.value
  if (type === 'TSImportType') return (source ?? argument?.literal)?.value
  return type === 'TSExternalModuleReference' ? expression.value : undefined
}

/** O que um `require()` ou `import()` recebe, ou undefined quando o nó não é um deles. */
function loadArgument({ type, callee, source, arguments: args }) {
  if (type === 'ImportExpression') return source
  return type === 'CallExpression' && callee.name === 'require' ? args[0] : undefined
}

/**
 * O que as regras não veem como import: módulo declarado ou carregado pelo Vitest, tipo global e uso do `require`
 * por outra via. Caminho que não é um texto simples também escapa delas.
 */
function inspect(parsed) {
  const declared = vitestLoads(parsed).map(({ path }) => writtenText(path, parsed))
  const found = { indirect: false, declared, imported: [], express: false }
  const references = new Set(requireReferences(parsed.scopeManager.globalScope))
  walk(parsed, (node, parent) => {
    if (references.has(node)) found.indirect ||= isIndirectReference(node, parent)
    if (isLoaderMember(node) || (node.type === 'Identifier' && node.name === 'createRequire')) found.indirect = true
    if (node.type === 'TSModuleDeclaration' && node.id.type === 'Literal') found.declared.push(node.id.value)
    const source = fixedSource(node)
    if (source) found.imported.push(source)
    const argument = loadArgument(node)
    const loaded = argument && writtenText(argument, parsed)
    if (loaded) found.declared.push(loaded)
    // O resto do caminho pode estar em outro texto do arquivo, como o de uma constante.
    if (argument && loaded.includes('*')) found.indirect = true
    if (node.type === 'TSQualifiedName' && node.left.name === 'Express') found.express = true
  })
  return found
}

/** Vínculos que não passam por um import, nas regras de camada e de pacote: G4, G6, G7, G12, G13 e G14. */
function layerReferences(root, aliases) {
  const rules = ['G4', 'G6', 'G7', 'G12', 'G13', 'G14'].map(ruleOf)
  const files = PARTS.flatMap((part) => listSources(root, part)).filter((file) => !isBuilt(file))
  return files.flatMap((file) => {
    const applicable = rules.filter((rule) => rule.applies(file))
    if (applicable.length === 0) return []
    const parsed = parseSource(fs.readFileSync(path.join(root, file), 'utf8'), file)
    // O arquivo com erro de sintaxe já é violação de cada regra.
    if (!parsed) return []
    const { indirect, declared, imported, express } = inspect(parsed)
    const literals = indirect ? [...declared, ...readLiterals(root, file)] : declared
    return applicable.flatMap((rule) => {
      const target =
        literals.find((literal) => loaded(root, aliases, file, literal).some(rule.forbids)) ??
        imported.find((literal) => aliasLoaded(root, aliases, file, literal).some(rule.forbids))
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
  const style = STYLE.test(from)
  const reaches = (target, extensions, exists) => {
    if (GLOB.test(target)) {
      const pattern = wildcardToRegExp(target)
      return apiFiles.some((file) => pattern.test(file))
    }
    if (!/^api(\/|$)/.test(target)) return false
    return extensions.some((extension) => exists(path.join(root, target + extension))) || (style && findStyle(root, target))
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
  const apiFiles = listFiles(root, 'api').filter((file) => !isBuilt(file))
  const files = listFiles(root, 'web').filter((file) => !isBuilt(file) && !file.endsWith('/package-lock.json'))
  const globs = globReads(root, aliases, 'web')
  return files.flatMap((file) => {
    const literals = literalsOutsideGlobs(root, file)
    const globbed = () => apiFiles.find((target) => globs.some(({ from, loads }) => from === file && loads(target)))
    const target = literals.find((literal) => reachesApi(root, aliases, file, literal, apiFiles)) ?? globbed()
    return target ? [{ rule: 'G8', file, target }] : []
  })
}

export function checkReferences(root, aliases) {
  const found = [...layerReferences(root, aliases), ...webReferences(root, aliases)]
  return {
    violations: found.map(({ rule, file }) => ({ rule, file })),
    details: found.map(({ rule, file, target }) => `${rule} ${file} -> ${target}`).join('\n'),
  }
}
