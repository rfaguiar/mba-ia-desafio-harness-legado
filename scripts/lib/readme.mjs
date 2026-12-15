import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { rulesMissingFrom } from './agent-docs.mjs'

/** As partes que o PRD pede no README, nesta ordem. */
const PARTS = ['Como rodar', 'Contas da seed', 'Gates', 'Decisões', 'Registro de incidentes']

/** Instruções da subida manual que o harness substituiu. */
const LEGACY = ['kill -9', 'lsof', 'docker compose up -d', 'docker compose down -v', 'npx prisma migrate deploy', '/tmp/balcao']

/** O nome de cada papel da API na tabela de contas. */
const ROLE_NAMES = { admin: 'admin', agent: 'atendente', customer: 'cliente' }

const INCIDENTS = 'docs/incidentes.md'
const EXAMPLES = 'gates/exemplos'

/** O texto fora dos blocos de código e as linhas de cada bloco, separadas. */
function splitBlocks(text) {
  const prose = []
  const blocks = []
  let block = null
  for (const line of text.split('\n')) {
    if (line.trimStart().startsWith('```')) {
      if (block) blocks.push(block)
      block = block ? null : []
    } else if (block) block.push(line)
    else prose.push(line)
  }
  return { prose: prose.join('\n'), blocks }
}

/** A linha de código sem o comentário de shell e sem espaços nas pontas. */
const withoutComment = (line) => line.replace(/(^|\s)#.*$/, '').trim()

/** O comentário de shell da linha, ou vazio. */
const commentOf = (line) => line.match(/(?:^|\s)#\s*(.*)$/)?.[1] ?? ''

/** Os títulos `##` fora dos blocos de código. */
function partTitles(text) {
  return [...splitBlocks(text).prose.matchAll(/^## (.+)$/gm)].map(([, title]) => title.trim())
}

/**
 * As partes que faltam no texto e as que estão fora da ordem: as que ficam de fora da maior sequência de partes que
 * aparece na ordem do PRD.
 */
export function missingParts(text) {
  const titles = partTitles(text)
  const longer = (a, b) => (b.length > a.length ? b : a)
  // Para cada parte presente, a maior sequência em ordem que termina nela, com a posição do título de cada uma.
  const sequences = []
  for (const part of PARTS) {
    const position = titles.indexOf(part)
    if (position === -1) continue
    const before = sequences.filter((sequence) => sequence.at(-1).position < position).reduce(longer, [])
    sequences.push([...before, { part, position }])
  }
  const kept = sequences.reduce(longer, []).map(({ part }) => part)
  return PARTS.filter((part) => !kept.includes(part))
}

/** O destino que o comando planta e o próprio README desfaz: o último argumento do `cp` e os do `rm`. */
function plantedPaths(words) {
  if (words[0] === 'cp') return words.slice(-1)
  if (words[0] === 'rm') return words.slice(1).filter((word) => !word.startsWith('-'))
  return []
}

/**
 * O texto com cada linha de bloco de código como um trecho entre crases, sem o comentário, para as funções de
 * `agent-docs.mjs`. Cada palavra com barra vira também um trecho, menos o destino que o exemplo planta e desfaz.
 */
export function checkableText(text) {
  const { prose, blocks } = splitBlocks(text)
  const spans = blocks.flat().flatMap((line) => {
    const command = withoutComment(line)
    if (!command || command.includes('`')) return []
    const words = command.split(/\s+/)
    const planted = plantedPaths(words)
    const paths = words.filter((word) => word.includes('/') && !planted.includes(word))
    return [command, ...paths]
  })
  return [prose, ...spans.map((span) => `\`${span}\``)].join('\n')
}

/** As células de uma linha de tabela, sem as bordas. */
const cellsOf = (line) => line.split('|').slice(1, -1).map((cell) => cell.trim())

/** A última célula da linha de tabela da regra, ou `undefined`. */
function toolOf(document, id) {
  const line = document.split('\n').find((row) => row.startsWith(`| ${id} |`))
  return line && cellsOf(line).at(-1)
}

/**
 * Os IDs cuja linha falta no texto, traz texto ou motivação diferente dos de `rules` ou ferramenta diferente da que
 * `gatesReadme` dá para o ID.
 */
export function ruleProblems(text, rules, gatesReadme) {
  const withMotivation = rules.filter((rule) => rule.motivation).map(({ id, motivation }) => ({ id, text: motivation }))
  const missing = new Set([...rulesMissingFrom(text, rules), ...rulesMissingFrom(text, withMotivation)])
  return rules
    .map(({ id }) => id)
    .filter((id) => missing.has(id) || toolOf(text, id) !== toolOf(gatesReadme, id))
}

/** Os exemplos de `gates/exemplos/`: a pasta e os campos do manifesto. */
function examplesOf(root) {
  return fs
    .readdirSync(path.join(root, EXAMPLES), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(root, EXAMPLES, entry.name, 'manifesto')))
    .map(({ name }) => {
      const manifest = fs.readFileSync(path.join(root, EXAMPLES, name, 'manifesto'), 'utf8')
      const field = (key) => manifest.match(new RegExp(`^${key}=(.+)$`, 'm'))?.[1].trim()
      return { folder: `${EXAMPLES}/${name}/`, rule: field('regra'), target: field('cita') }
    })
}

/** O bloco aplica o `.modelo` versionado da pasta no destino, anuncia a linha `<regra> <destino>` e desfaz. */
function appliesExample(block, { folder, rule, target }, versioned) {
  const commands = block.map((line) => withoutComment(line).split(/\s+/))
  const copies = commands.some(
    ([name, ...args]) =>
      name === 'cp' &&
      args.length === 2 &&
      args[0].startsWith(folder) &&
      args[0].endsWith('.modelo') &&
      versioned.has(args[0]) &&
      args[1] === target,
  )
  const announces = block.some((line) => withoutComment(line) === 'npm run gates' && commentOf(line).endsWith(`${rule} ${target}`))
  const undoes = commands.some(([name, ...args]) => name === 'rm' && args.includes(target))
  return copies && announces && undoes
}

/** As regras de `gates/exemplos/*\/manifesto` sem um bloco de código que aplique, confira e desfaça o exemplo. */
export function exampleProblems(text, root) {
  const { blocks } = splitBlocks(text)
  const versioned = new Set(
    execFileSync('git', ['ls-files', '-z', EXAMPLES], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean),
  )
  return examplesOf(root)
    .filter((example) => !blocks.some((block) => appliesExample(block, example, versioned)))
    .map(({ rule }) => rule)
}

/** As contas de `api/prisma/seed.ts`: e-mail, senha e papel. */
function seedAccounts(root) {
  const seed = fs.readFileSync(path.join(root, 'api/prisma/seed.ts'), 'utf8')
  const pattern = /email:\s*'([^']+)',\s*password:\s*'([^']+)',\s*role:\s*'([^']+)'/g
  return [...seed.matchAll(pattern)].map(([, email, password, role]) => ({ email, password, role }))
}

/** As linhas de tabela cuja segunda célula é um e-mail: papel, e-mail e senha, sem crases. */
function accountRows(text) {
  return text
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .map((line) => cellsOf(line).map((cell) => cell.replace(/`/g, '')))
    .filter(([, email]) => /^[^\s@]+@[^\s@]+$/.test(email ?? ''))
    .map(([role, email, password]) => ({ role, email, password }))
}

/**
 * Os e-mails da seed sem linha igual na tabela de contas (papel, e-mail e senha) e os e-mails da tabela que a seed
 * não cria.
 */
export function accountProblems(text, root) {
  const accounts = seedAccounts(root)
  const rows = accountRows(text)
  const matches = (account) => (row) =>
    row.email === account.email &&
    row.password === account.password &&
    row.role.split(/\s+/)[0] === ROLE_NAMES[account.role]
  const missing = accounts.filter((account) => !rows.some(matches(account))).map(({ email }) => email)
  const unknown = rows.filter(({ email }) => !accounts.some((account) => account.email === email)).map(({ email }) => email)
  return [...new Set([...missing, ...unknown])]
}

/** O texto da parte `## <título>`, até o próximo título `##`. */
function partText(text, title) {
  const { prose } = splitBlocks(text)
  const start = prose.search(new RegExp(`^## ${title}$`, 'm'))
  if (start === -1) return ''
  const afterTitle = prose.slice(start).replace(/^.*\n?/, '')
  return afterTitle.split(/^## /m)[0]
}

/** `docs/incidentes.md`, se a parte "Registro de incidentes" não traz um link Markdown para ele. */
export function incidentLinkProblems(text) {
  return partText(text, 'Registro de incidentes').includes(`](${INCIDENTS})`) ? [] : [INCIDENTS]
}

/** Os trechos da subida manual que o texto traz. */
export function legacyProblems(text) {
  return LEGACY.filter((snippet) => text.includes(snippet))
}
