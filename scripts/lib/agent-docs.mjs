import fs from 'node:fs'
import path from 'node:path'

/** Pastas da raiz que não são do repositório: dependências, Git e os dados da cópia. */
const NOT_VERSIONED = new Set(['.git', 'node_modules', '.balcao'])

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

/** Os caminhos que o texto cita: começam por uma entrada da raiz do repositório, sem o sufixo de linha `:N`. */
export function citedPaths(text, root) {
  const entries = fs.readdirSync(root).filter((entry) => !NOT_VERSIONED.has(entry))
  const isPath = (candidate) => entries.some((entry) => candidate === entry || candidate.startsWith(`${entry}/`))
  const candidates = [...codeSpans(text), ...linkTargets(text)]
    .filter((candidate) => !/\s/.test(candidate))
    .map((candidate) => candidate.replace(/:\d+(-\d+)?$/, ''))
  return [...new Set(candidates.filter(isPath))]
}

/** Um trecho do caminho com `<...>` ou `*` vira expressão em que cada um é qualquer trecho sem barra. */
function segmentPattern(segment) {
  const escaped = segment.replace(/[.+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^${escaped.replace(/<[^>]+>|\*/g, '[^/]*')}$`)
}

function children(folder) {
  try {
    return fs.readdirSync(folder, { withFileTypes: true }).filter((entry) => !NOT_VERSIONED.has(entry.name))
  } catch {
    return []
  }
}

/** Algum caminho existente casa com os trechos a partir de `folder`. A barra final pede uma pasta. */
function matches(folder, segments, wantsFolder) {
  if (segments.length === 0) return !wantsFolder || fs.statSync(folder).isDirectory()
  const [segment, ...rest] = segments
  const subfolders = () => children(folder).filter((entry) => entry.isDirectory())
  if (segment === '**') {
    return (
      matches(folder, rest, wantsFolder) ||
      subfolders().some((entry) => matches(path.join(folder, entry.name), segments, wantsFolder))
    )
  }
  if (!/[<*]/.test(segment)) {
    const next = path.join(folder, segment)
    return fs.existsSync(next) && matches(next, rest, wantsFolder)
  }
  const pattern = segmentPattern(segment)
  return children(folder).some((entry) => pattern.test(entry.name) && matches(path.join(folder, entry.name), rest, wantsFolder))
}

/** Os caminhos citados que nenhum caminho existente casa. */
export function missingPaths(text, root) {
  return citedPaths(text, root).filter((cited) => !matches(root, cited.split('/').filter(Boolean), cited.endsWith('/')))
}

/** `npm test` roda o script `test`; `npm run <script>`, o script nomeado. */
function scriptOf(words) {
  if (words[1] === 'test') return 'test'
  if (words[1] === 'run') return words[2]
  return undefined
}

/**
 * Os comandos npm citados entre crases, depois de atribuições `NOME=valor` opcionais: o script e a pasta do
 * `package.json` dele. Os argumentos depois de `--` não entram.
 */
export function citedCommands(text) {
  return codeSpans(text).flatMap((command) => {
    const words = command.split(/\s+/)
    while (/^[A-Z_][A-Z0-9_]*=/.test(words[0] ?? '')) words.shift()
    if (words[0] !== 'npm') return []
    const own = words.includes('--') ? words.slice(0, words.indexOf('--')) : words
    const script = scriptOf(own)
    if (!script) return []
    const prefix = own.indexOf('--prefix')
    return [{ command, folder: prefix > 0 ? own[prefix + 1] : '.', script }]
  })
}

function scriptsOf(root, folder) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, folder, 'package.json'), 'utf8')).scripts ?? {}
  } catch {
    return {}
  }
}

/** Os comandos citados cujo script não existe no `package.json` da raiz ou da pasta de `--prefix`. */
export function missingScripts(text, root) {
  return citedCommands(text)
    .filter(({ folder, script }) => !Object.hasOwn(scriptsOf(root, folder), script))
    .map(({ command }) => command)
}

/** Os `<...>` que aparecem entre crases e em nenhum lugar fora delas, onde uma frase os explicaria. */
export function unexplainedPlaceholders(text) {
  const prose = text.replace(/`[^`\n]+`/g, ' ')
  const placeholders = codeSpans(text).flatMap((span) => span.match(/<[^<>\s]+>/g) ?? [])
  return [...new Set(placeholders)].filter((placeholder) => !prose.includes(placeholder))
}

/** Os IDs de `rules` sem uma linha do documento que traga o ID numa célula e o texto da regra, igual. */
export function rulesMissingFrom(document, rules) {
  const lines = document.split('\n')
  const isDocumented = ({ id, text }) => lines.some((line) => line.includes(`| ${id} |`) && line.includes(text))
  return rules.filter((rule) => !isDocumented(rule)).map(({ id }) => id)
}

/** Instruções do `CLAUDE.md` do legado que não existem ou não valem mais. */
const LEGACY = ['npm run migrate', 'kill -9', 'api/src/controllers', 'api/tests/', '5173']

/** O que falta ou sobra na entrada do Claude Code: a importação do índice e as instruções do legado. */
export function entryProblems(text) {
  const imports = text.split('\n').some((line) => line.trim() === '@AGENTS.md')
  return [
    ...(imports ? [] : ['falta a linha @AGENTS.md']),
    ...LEGACY.filter((snippet) => text.includes(snippet)).map((snippet) => `traz ${snippet}`),
  ]
}
