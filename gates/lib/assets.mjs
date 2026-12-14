import fs from 'node:fs'
import path from 'node:path'
import { aliasTargets, loadAliases } from './aliases.mjs'
import { globReads, literalsOutsideGlobs } from './glob-reads.mjs'
import { walk, wildcardToRegExp } from './literals.mjs'
import { parseSource } from './parse.mjs'
import { isBuilt, listFiles, SOURCE, STYLE } from './sources.mjs'
import { findStyle } from './styles.mjs'
import { guard } from './tool.mjs'

// A ferramenta só confere código e, no front, folha de estilo. O resto é usado quando alguém escreve o caminho dele: na
// API nenhum import carrega uma folha, que só pode ser lida do disco.
const CHECKED_BY_TOOL = (file) =>
  SOURCE.test(file) || (STYLE.test(file) && file.startsWith('web/')) || file.endsWith('/.DS_Store')
const REFERRER = (file) => SOURCE.test(file) || STYLE.test(file) || file.endsWith('.html')

// O Vitest acha o snapshot pelo nome do arquivo de teste, sem nenhum código citar o caminho.
const SNAPSHOT = /^(.*\/)__snapshots__\/([^/]+\.(?:test|spec)\.[cm]?[jt]sx?)\.snap$/
const SNAPSHOT_MATCHERS = ['toMatchSnapshot', 'toThrowErrorMatchingSnapshot']

/** O arquivo é o snapshot de um teste que existe e compara com snapshot. */
function isSnapshotInUse(root, file) {
  const [, folder, name] = SNAPSHOT.exec(file) ?? []
  const test = name && path.join(root, folder, name)
  const parsed = test && fs.existsSync(test) && parseSource(fs.readFileSync(test, 'utf8'), test)
  let used = false
  if (parsed) walk(parsed, (node) => (used ||= SNAPSHOT_MATCHERS.includes(node.property?.name)))
  return used
}

const matches = (resolved, file) => (resolved.includes('*') ? wildcardToRegExp(resolved).test(file) : resolved === file)

/** O texto, escrito no arquivo `from` da parte, aponta para o arquivo, direto ou por apelido. */
function references(aliases, part, from, literal, file) {
  const target = literal.replace(/[?#].*$/, '')
  if (target === '') return false
  const bases = []
  if (target.startsWith('/')) bases.push(part, `${part}/public`)
  else if (target.startsWith('.') || !SOURCE.test(from)) bases.push(path.posix.dirname(from))
  // Nome solto, como em `path.join(__dirname, 'tabela.json')`.
  if (!/^[./]/.test(target) && !target.includes('*') && file.endsWith(`/${target}`)) return true
  const resolved = [...bases.map((base) => path.posix.join(base, target)), ...aliasTargets(aliases, from, literal)]
  const loaded = (candidate) => STYLE.test(from) && findStyle(aliases.root, candidate) === file
  return resolved.some((candidate) => matches(candidate, file) || loaded(candidate))
}

// Só o código monta nome em execução.
const LISTS_FOLDER = /\breaddir(Sync)?\b/
const OWN_FOLDER = /\b__dirname\b|\bimport\.meta\b/

// Uma interpolação no começo, como `${__dirname}/...`, vale a pasta de quem escreve.
const fromOwnFolder = (literal) => literal.replace(/^\*\//, './')

/** A pasta é a que o texto aponta a partir de quem o escreveu, ou a que termina com ele. */
function namesFolder(from, literal, folder) {
  if (literal.includes('*') || literal === '') return false
  if (path.posix.join(path.posix.dirname(from), literal) === folder) return true
  return !literal.startsWith('.') && `/${folder}`.endsWith(`/${literal.replace(/\/$/, '')}`)
}

/**
 * O nome do arquivo é montado em execução: o código cita a pasta, inteira ou dentro do próprio padrão, e usa um nome
 * com interpolação, como `${nome}.html`, ou lista a pasta.
 */
function readsFromFolder({ from, literals, listsFolder, ownFolder }, file) {
  if (!SOURCE.test(from)) return false
  const folder = path.posix.dirname(file)
  const cited = literals.some((literal) => namesFolder(from, fromOwnFolder(literal), folder))
  if (listsFolder && cited) return true
  return literals.some((literal) => {
    const written = fromOwnFolder(literal)
    const name = path.posix.basename(written)
    if (!/\*.*\.\w+$/.test(name) || !wildcardToRegExp(name).test(path.posix.basename(file))) return false
    const own = written.includes('/') ? path.posix.dirname(written) : null
    if (own && own !== '.') return !own.includes('*') && namesFolder(from, own, folder)
    return cited || (ownFolder && folder === path.posix.dirname(from))
  })
}

/** O que um arquivo da parte diz sobre outros: os textos e, no código, como ele lê pastas. */
function referrerOf(root, from) {
  const code = SOURCE.test(from) ? fs.readFileSync(path.join(root, from), 'utf8') : ''
  return { from, literals: literalsOutsideGlobs(root, from), listsFolder: LISTS_FOLDER.test(code), ownFolder: OWN_FOLDER.test(code) }
}

/** Arquivo de src/ que a ferramenta não confere e que nenhum arquivo da parte cita. */
export function checkAssets(root, part) {
  return guard(['G10'], `${part}/src`, async () => {
    const assets = listFiles(root, `${part}/src`).filter((file) => !CHECKED_BY_TOOL(file))
    if (assets.length === 0) return { violations: [], details: '' }
    const referrers = listFiles(root, part)
      .filter((file) => REFERRER(file) && !isBuilt(file))
      .map((from) => referrerOf(root, from))
    const aliases = await loadAliases(root)
    const cites = (file, referrer) =>
      referrer.literals.some((literal) => references(aliases, part, referrer.from, literal, file)) ||
      readsFromFolder(referrer, file)
    const globs = globReads(root, aliases, part)
    const globbed = (file) => globs.some(({ loads }) => loads(file))
    const used = (file) => isSnapshotInUse(root, file) || globbed(file) || referrers.some((referrer) => cites(file, referrer))
    const unused = assets.filter((file) => !used(file))
    return {
      violations: unused.map((file) => ({ rule: 'G10', file })),
      details: unused.map((file) => `${file} sem uso: nenhum código, folha de estilo ou HTML cita o caminho`).join('\n'),
    }
  })
}
