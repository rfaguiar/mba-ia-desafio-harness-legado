import fs from 'node:fs'
import path from 'node:path'
import cruiser from '../config/dependency-cruiser.cjs'
import { isIndirectReference, isLoaderMember, requireReferences } from './indirect-require.mjs'
import { globToRegExp, readLiterals, walk } from './literals.mjs'
import { parseSource } from './parse.mjs'
import { listFiles, listSources } from './sources.mjs'

const EXTENSIONS = ['', '.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs', '.d.ts', '.json', '.css', '.scss', '.sass', '.less']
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

const isFile = (root, file) => fs.statSync(path.join(root, file), { throwIfNoEntry: false })?.isFile()

/** O arquivo que um caminho escrito num código carrega, ou o próprio texto quando ele é o nome de um pacote. */
function loaded(root, from, literal) {
  if (!RELATIVE.test(literal)) return literal
  const base = path.posix.join(path.posix.dirname(from), literal)
  const candidates = [base, `${base}/index`].flatMap((stem) => EXTENSIONS.map((extension) => stem + extension))
  return candidates.find((file) => isFile(root, file))
}

/** O que as regras não veem como import: módulo declarado, tipo global e uso do `require` por outra via. */
function inspect(parsed) {
  const found = { indirect: false, declared: [], express: false }
  const references = new Set(requireReferences(parsed.scopeManager.globalScope))
  walk(parsed, (node, parent) => {
    if (references.has(node)) found.indirect ||= isIndirectReference(node, parent)
    if (isLoaderMember(node) || (node.type === 'Identifier' && node.name === 'createRequire')) found.indirect = true
    if (node.type === 'TSModuleDeclaration' && node.id.type === 'Literal') found.declared.push(node.id.value)
    if (node.type === 'TSQualifiedName' && node.left.name === 'Express') found.express = true
  })
  return found
}

/** Vínculos das camadas da API que não passam por um import: G4, G6 e G7. */
function apiReferences(root) {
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
      const target = literals.find((literal) => rule.forbids(loaded(root, file, literal) ?? ''))
      const global = express && rule.name === 'G6' ? 'Express (tipo global)' : undefined
      const found = target ?? global
      return found ? [{ rule: rule.name, file, target: found }] : []
    })
  })
}

/** O texto escrito num arquivo do front alcança algo que existe na API. */
function reachesApi(root, from, literal, apiFiles) {
  const written = literal.replace(/[?#].*$/, '')
  // Em folha de estilo, HTML e JSON, o caminho sem `./` também é relativo ao arquivo.
  const relative = RELATIVE.test(written) || (!/\.[cm]?[jt]sx?$/.test(from) && written.includes('/'))
  if (!relative) return false
  const directory = written.startsWith('/') ? 'web' : path.posix.dirname(from)
  const target = path.posix.join(directory, written)
  if (GLOB.test(target)) {
    const pattern = globToRegExp(target)
    return apiFiles.some((file) => pattern.test(file))
  }
  if (!/^api(\/|$)/.test(target)) return false
  return EXTENSIONS.some((extension) => fs.existsSync(path.join(root, target + extension)))
}

/** O front também carrega arquivo por `import.meta.glob`, `new URL()`, folha de estilo, HTML e apelido: G8. */
function webReferences(root) {
  const apiFiles = listFiles(root, 'api').filter((file) => !BUILD.test(file))
  const files = listFiles(root, 'web').filter((file) => !BUILD.test(file) && !file.endsWith('/package-lock.json'))
  return files.flatMap((file) => {
    const target = readLiterals(root, file).find((literal) => reachesApi(root, file, literal, apiFiles))
    return target ? [{ rule: 'G8', file, target }] : []
  })
}

export function checkReferences(root) {
  const found = [...apiReferences(root), ...webReferences(root)]
  return {
    violations: found.map(({ rule, file }) => ({ rule, file })),
    details: found.map(({ rule, file, target }) => `${rule} ${file} -> ${target}`).join('\n'),
  }
}
