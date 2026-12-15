import fs from 'node:fs'
import path from 'node:path'
import { runGit } from './commands.mjs'

/** Os arquivos que o Git versiona na raiz, inclusive os do índice ainda sem commit. Falha quando o Git falha. */
export function versionedFiles(root, git = runGit) {
  const result = git(['ls-files', '-z'], root)
  if (result.status !== 0) throw new Error(`git ls-files falhou em ${root}: ${result.stderr ?? result.error?.message}`)
  return result.stdout.split('\0').filter(Boolean)
}

/** As pastas dos arquivos, como caminhos a partir da raiz terminados com barra. */
function foldersOf(files) {
  return [...new Set(files.flatMap((file) => [...file.matchAll(/\//g)].map(({ index }) => file.slice(0, index + 1))))]
}

/** As linhas do texto, contadas como o `wc -l`: o número de quebras de linha. */
export function countLines(text) {
  return text.split('\n').length - 1
}

/** Os trechos entre crases, numa linha só. */
function codeSpans(text) {
  return [...text.matchAll(/`([^`\n]+)`/g)].map(([, span]) => span)
}

/** Os destinos relativos dos links Markdown, sem a âncora. */
function linkTargets(text) {
  return [...text.matchAll(/\]\(([^)\s]+)\)/g)]
    .map(([, target]) => target.split('#')[0])
    .filter((target) => target && !/^[a-z]+:/i.test(target))
}

/**
 * Caminho relativo de arquivo ou pasta: a primeira pasta é um nome (letra ou `_`, com `.` opcional na frente), e o
 * caminho termina com barra ou com extensão. Fica de fora o que começa por `/`, `../`, `~`, `$`, `@`, `<`, `-` ou traz
 * `:` na primeira pasta, como URL, pacote, opção, placeholder e endereço.
 */
const RELATIVE_PATH = /^\.?[A-Za-z_][\w.-]*\/(?:\S*\/|\S*\.[A-Za-z0-9]+)?$/

/** Os caminhos que o Git ignora na raiz, como o estado de execução da cópia. Falha quando o Git falha. */
function ignoredPaths(paths, root) {
  if (!paths.length) return new Set()
  const result = runGit(['check-ignore', '--', ...paths], root)
  if (result.status > 1) throw new Error(`git check-ignore falhou em ${root}: ${result.stderr ?? result.error?.message}`)
  return new Set(result.stdout.split('\n').filter(Boolean))
}

/**
 * Os caminhos que o texto cita, sem o sufixo de linha `:N`: os que começam por uma entrada versionada da raiz e os
 * caminhos relativos de outra raiz que o Git não ignora.
 */
export function citedPaths(text, root) {
  const entries = [...new Set(versionedFiles(root).map((file) => file.split('/')[0]))]
  const isVersioned = (candidate) => entries.some((entry) => candidate === entry || candidate.startsWith(`${entry}/`))
  const candidates = [...codeSpans(text), ...linkTargets(text)]
    .filter((candidate) => !/\s/.test(candidate))
    .map((candidate) => candidate.replace(/:\d+(-\d+)?$/, ''))
  const others = candidates.filter((candidate) => !isVersioned(candidate) && RELATIVE_PATH.test(candidate))
  const ignored = ignoredPaths([...new Set(others)], root)
  const isCited = (candidate) => isVersioned(candidate) || (RELATIVE_PATH.test(candidate) && !ignored.has(candidate))
  return [...new Set(candidates.filter(isCited))]
}

/**
 * O caminho citado vira expressão: cada `<...>` ou `*` é qualquer trecho sem barra, e `**` são zero ou mais pastas.
 * A barra final pede uma pasta.
 */
function pathPattern(cited) {
  const body = cited
    .replace(/\/$/, '')
    .split('/')
    .map((segment) => (segment === '**' ? '\0' : segment.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/<[^>]+>|\*/g, '[^/]*')))
    .join('/')
    .replace(/\0\//g, '(?:[^/]+/)*')
    .replace(/\/?\0$/, '(?:/[^/]+)*')
  return new RegExp(`^${body}${cited.endsWith('/') ? '/' : '/?'}$`)
}

/**
 * Os caminhos citados que nenhum caminho versionado e presente no disco casa. Um arquivo vale se está no índice e
 * existe; uma pasta, se tem um arquivo que vale. O disco é consultado só nos candidatos que casam com a citação.
 */
export function missingPaths(text, root) {
  const files = versionedFiles(root)
  const exists = new Map()
  const present = (file) => {
    if (!exists.has(file)) exists.set(file, fs.existsSync(path.join(root, file)))
    return exists.get(file)
  }
  const isValid = (candidate) =>
    candidate.endsWith('/') ? files.some((file) => file.startsWith(candidate) && present(file)) : present(candidate)
  const candidates = [...files, ...foldersOf(files)]
  return citedPaths(text, root).filter((cited) => {
    const pattern = pathPattern(cited)
    return !candidates.some((candidate) => pattern.test(candidate) && isValid(candidate))
  })
}

/** `npm test` roda o script `test`; `npm run <script>`, o script nomeado. */
function scriptOf(words) {
  if (words[1] === 'test') return 'test'
  if (words[1] === 'run') return words[2]
  return undefined
}

/** A pasta de `--prefix <pasta>` ou `--prefix=<pasta>`; `null` se há outra opção, que não é reconhecida. */
function prefixOf(words) {
  let folder = '.'
  for (let i = 1; i < words.length; i++) {
    if (words[i] === '--prefix') folder = words[++i]
    else if (words[i].startsWith('--prefix=')) folder = words[i].slice('--prefix='.length)
    else if (words[i].startsWith('-')) return null
  }
  return folder
}

/**
 * As partes do trecho separadas por `&&`, `||`, `;`, `|` e `&` fora de aspas, cada uma com as palavras e o operador
 * que vem depois dela (vazio na última); `null` se há substituição de comando `$(` fora de aspas.
 */
function splitChain(span) {
  const parts = [{ text: '', after: '' }]
  let quote = null
  for (let i = 0; i < span.length; i++) {
    const char = span[i]
    if (quote) {
      if (char === quote) quote = null
    } else if (char === "'" || char === '"') quote = char
    else if (char === '$' && span[i + 1] === '(') return null
    else if ('&|;'.includes(char)) {
      const double = (char === '&' || char === '|') && span[i + 1] === char
      parts.at(-1).after = double ? char + char : char
      if (double) i++
      parts.push({ text: '', after: '' })
      continue
    }
    parts.at(-1).text += char
  }
  return parts.map(({ text, after }) => ({ words: text.trim().split(/\s+/).filter(Boolean), after }))
}

/** As partes de `splitChain`; `null` também se há redirecionamento fora de aspas, que não dá para conferir. */
function chainedParts(span) {
  const parts = splitChain(span)
  const isRedirect = (word) => /^(\d*>|<)/.test(word) && !/^<[^<>\s]+>/.test(word)
  return parts?.some(({ words }) => words.some(isRedirect)) ? null : parts
}

/**
 * Os `cd` que valem antes de cada parte e os que valem depois do trecho, como num terminal. Um `cd` num pipeline
 * (`|`) roda num subshell e não muda a pasta de ninguém; a lista que termina em `&` roda em segundo plano, e a pasta
 * volta à de antes dela.
 */
function cdsAlong(parts) {
  let cds = []
  let listStart = cds
  const before = parts.map(({ words, after }, i) => {
    const current = cds
    if (words[0] === 'cd' && parts[i - 1]?.after !== '|' && after !== '|') cds = [...cds, words]
    if (after === '&') cds = listStart
    if (after === ';' || after === '&') listStart = cds
    return current
  })
  return { before, after: cds }
}

/** Os `cd <pasta>` do comando que ainda valem depois dele, como num terminal; nenhum se há `$(`. */
export function lastingCds(command) {
  const parts = splitChain(command)
  return parts ? cdsAlong(parts).after.map((words) => words.join(' ')) : []
}

/** As palavras do comando sem as atribuições `NOME=valor` iniciais. */
function withoutAssignments(words) {
  const index = words.findIndex((word) => !/^[A-Z_][A-Z0-9_]*=/.test(word))
  return index === -1 ? [] : words.slice(index)
}

/**
 * O script e a pasta do `package.json` de um comando npm rodado em `cwd`; sem script se a forma não é reconhecida.
 */
function npmCommand(words, cwd) {
  if (words[0] !== 'npm') return { folder: cwd, script: undefined }
  const own = words.includes('--') ? words.slice(0, words.indexOf('--')) : words
  const folder = prefixOf(own)
  return { folder: path.posix.join(cwd, folder ?? '.'), script: folder === null ? undefined : scriptOf(own) }
}

/** A pasta depois de `cd <pasta>` a partir de `cwd`; `null` se a forma não é reconhecida ou a pasta sai da raiz. */
function cdFolder(words, cwd) {
  if (words.length !== 2 || /^[-~/$]/.test(words[1])) return null
  const folder = path.posix.join(cwd, words[1])
  return folder === '..' || folder.startsWith('../') ? null : folder
}

/**
 * Os comandos npm citados entre crases, depois de atribuições `NOME=valor` opcionais: o script e a pasta do
 * `package.json` dele, sem script se a forma não é reconhecida. Os argumentos depois de `--` não entram. Um trecho
 * encadeado por operador de shell dá um comando por parte; `cd <pasta>` muda a pasta das partes seguintes, menos
 * num pipeline ou em segundo plano; outra
 * parte que não é npm, substituição de comando e redirecionamento tornam o trecho não reconhecido.
 */
export function citedCommands(text) {
  return codeSpans(text).flatMap(spanCommands)
}

/**
 * Os comandos npm de um trecho entre crases, um por parte encadeada que não é `cd`; nenhum se nenhuma parte é npm. Um
 * `cd` que não dá para seguir torna o resto do trecho não reconhecido.
 */
function spanCommands(command) {
  const unrecognized = { command, folder: '.', script: undefined }
  const parts = chainedParts(command)?.map((part) => ({ ...part, words: withoutAssignments(part.words) }))
  if (!parts) return command.split(/\s+/).includes('npm') ? [unrecognized] : []
  if (!parts.some(({ words: [name] }) => name === 'npm')) return []
  const { before } = cdsAlong(parts)
  const commands = []
  for (const [i, { words }] of parts.entries()) {
    if (words[0] === 'cd') continue
    const cwd = before[i].reduce((folder, cd) => folder && cdFolder(cd, folder), '.')
    if (cwd === null) return [...commands, unrecognized]
    if (words.length || i < parts.length - 1) commands.push({ command, ...npmCommand(words, cwd) })
  }
  return commands
}

function scriptsOf(root, folder) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, folder, 'package.json'), 'utf8')).scripts ?? {}
  } catch {
    return {}
  }
}

/**
 * Os comandos citados de forma não reconhecida, sem script, ou cujo script não existe no `package.json` da raiz ou
 * da pasta de `--prefix`.
 */
export function missingScripts(text, root) {
  const isMissing = ({ folder, script }) => !script || !Object.hasOwn(scriptsOf(root, folder), script)
  return codeSpans(text).filter((span) => spanCommands(span).some(isMissing))
}

/**
 * Os `<...>` que aparecem entre crases e em nenhum lugar fora delas, onde uma frase os explicaria. Fora das crases,
 * vale também a forma escapada `\<...\>`, que o GitHub mostra em vez de tratar como tag.
 */
export function unexplainedPlaceholders(text) {
  const prose = text.replace(/`[^`\n]+`/g, ' ').replace(/\\([<>])/g, '$1')
  const placeholders = codeSpans(text).flatMap((span) => span.match(/<[^<>\s]+>/g) ?? [])
  return [...new Set(placeholders)].filter((placeholder) => !prose.includes(placeholder))
}

/** Os IDs de `rules` sem uma linha do documento que traga o ID numa célula e o texto da regra, igual. */
export function rulesMissingFrom(document, rules) {
  const lines = document.split('\n')
  const isDocumented = ({ id, text }) => lines.some((line) => line.includes(`| ${id} |`) && line.includes(text))
  return rules.filter((rule) => !isDocumented(rule)).map(({ id }) => id)
}

/** Os trechos de `snippets` que o texto traz. */
export function snippetsIn(text, snippets) {
  return snippets.filter((snippet) => text.includes(snippet))
}

/** Instruções do `CLAUDE.md` do legado que não existem ou não valem mais. */
const LEGACY = ['npm run migrate', 'kill -9', 'api/src/controllers', 'api/tests/', '5173']

/** O que falta ou sobra na entrada do Claude Code: a importação do índice e as instruções do legado. */
export function entryProblems(text) {
  const imports = text.split('\n').some((line) => line.trim() === '@AGENTS.md')
  return [
    ...(imports ? [] : ['falta a linha @AGENTS.md']),
    ...snippetsIn(text, LEGACY).map((snippet) => `traz ${snippet}`),
  ]
}
