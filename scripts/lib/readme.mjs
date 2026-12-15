import fs from 'node:fs'
import path from 'node:path'
import { lastingCds, rulesMissingFrom, snippetsIn, versionedFiles } from './agent-docs.mjs'

/** As partes que o PRD pede no README, nesta ordem. */
export const PARTS = ['Como rodar', 'Contas da seed', 'Gates', 'Decisões', 'Registro de incidentes']

/** Instruções da subida manual que o harness substituiu. */
const LEGACY = ['kill -9', 'lsof', 'docker compose up -d', 'docker compose down -v', 'npx prisma migrate deploy', '/tmp/balcao']

/** O nome de cada papel da API na tabela de contas. */
const ROLE_NAMES = { admin: 'admin', agent: 'atendente', customer: 'cliente' }

const INCIDENTS = 'docs/incidentes.md'
const EXAMPLES = 'gates/exemplos'

/** A cerca de bloco de código da linha: a marca (três ou mais crases ou tis) e o resto da linha. */
const fenceOf = (line) => line.trimStart().match(/^(`{3,}|~{3,})(.*)$/)

/**
 * O texto fora dos blocos de código e as linhas de cada bloco, separadas. Como no CommonMark, a cerca fecha só com a
 * mesma marca, de pelo menos o mesmo comprimento e sem mais nada na linha, e o bloco sem fechamento vai até o fim.
 */
function splitBlocks(text) {
  const prose = []
  const blocks = []
  let open = null
  for (const line of text.split('\n')) {
    const fence = fenceOf(line)
    if (!open && fence && !(fence[1][0] === '`' && fence[2].includes('`'))) {
      open = { mark: fence[1], lines: [] }
    } else if (open && fence && fence[1][0] === open.mark[0] && fence[1].length >= open.mark.length && !fence[2].trim()) {
      blocks.push(open.lines)
      open = null
    } else if (open) open.lines.push(line)
    else prose.push(line)
  }
  if (open) blocks.push(open.lines)
  return { prose: prose.join('\n'), blocks }
}

/** Onde começa o comentário de shell da linha: um `#` no início de uma palavra, fora de aspas; ou o fim da linha. */
function commentStart(line) {
  let quote = null
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (quote) {
      if (char === quote) quote = null
      else if (char === '\\' && quote === '"') i++
    } else if (char === '\\') i++
    else if (char === "'" || char === '"') quote = char
    else if (char === '#' && (i === 0 || /[\s;&|()<>]/.test(line[i - 1]))) return i
  }
  return line.length
}

/** A linha de código sem o comentário de shell e sem espaços nas pontas. */
const withoutComment = (line) => line.slice(0, commentStart(line)).trim()

/** O comentário de shell da linha, sem o `#` e os espaços nas pontas, ou vazio. */
const commentOf = (line) => line.slice(commentStart(line) + 1).trim()

/** As partes `## <título>` fora dos blocos de código: o título, aparado, e o texto até o próximo `##`. */
function sectionsOf(text) {
  return splitBlocks(text)
    .prose.split(/^(?=## )/m)
    .filter((section) => section.startsWith('## '))
    .map((section) => {
      const [title, ...body] = section.split('\n')
      return { title: title.slice(3).trim(), body: body.join('\n') }
    })
    .filter(({ title }) => title)
}

/** Os títulos `##` fora dos blocos de código. */
const partTitles = (text) => sectionsOf(text).map(({ title }) => title)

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

/**
 * Os destinos que o texto planta com `cp` e que o manifesto de um exemplo cita: o próprio README os cria e os desfaz,
 * então eles não precisam existir no repositório.
 */
function plantedPaths(blocks, root) {
  const targets = new Set(examplesOf(root).map(({ target }) => target))
  return new Set(
    blocks
      .flat()
      .map((line) => withoutComment(line).split(/\s+/))
      .filter(([name]) => name === 'cp')
      .map((words) => words.at(-1))
      .filter((destination) => targets.has(destination)),
  )
}

/**
 * O texto com cada linha de bloco de código como trechos entre crases, sem o comentário, para as funções de
 * `agent-docs.mjs`: um trecho por parte entre as crases da linha, depois dos `cd` das linhas anteriores do bloco que
 * ainda valem, como num terminal, e um por palavra com barra, sem aspas, menos os destinos que o texto planta e desfaz.
 */
export function checkableText(text, root) {
  const { prose, blocks } = splitBlocks(text)
  const planted = plantedPaths(blocks, root)
  const spans = blocks.flatMap((block) => {
    const cds = []
    return block.flatMap((line) => {
      const command = withoutComment(line)
      const pieces = command
        .split('`')
        .map((piece) => piece.trim())
        .filter(Boolean)
        .map((piece) => [...cds, piece].join(' && '))
      const words = command.replace(/['"]/g, '').split(/[\s`]+/)
      const paths = words.filter((word) => word.includes('/') && !planted.has(word))
      cds.push(...lastingCds(command))
      return [...pieces, ...paths]
    })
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

/**
 * O bloco aplica o `.modelo` versionado da pasta no destino, confere com `npm run gates` anunciando a linha
 * `<regra> <destino>` e desfaz com `rm`, nessa ordem: sem `rm` do destino entre o `cp` e a conferência e sem `cp` para o
 * destino depois do último `rm`.
 */
function appliesExample(block, { folder, rule, target }, versioned) {
  const fromModel = (source) => source.startsWith(folder) && source.endsWith('.modelo') && versioned.has(source)
  const announces = (line) => withoutComment(line) === 'npm run gates' && commentOf(line).endsWith(`${rule} ${target}`)
  let state = 'clean'
  for (const line of block) {
    const [name, ...args] = withoutComment(line).split(/\s+/)
    if (name === 'cp' && args.at(-1) === target) {
      state = args.length === 2 && fromModel(args[0]) ? 'applied' : 'other'
    } else if (name === 'rm' && args.includes(target)) {
      state = state === 'checked' || state === 'undone' ? 'undone' : 'clean'
    } else if (state === 'applied' && announces(line)) state = 'checked'
  }
  return state === 'undone'
}

/** As regras de `gates/exemplos/*\/manifesto` sem um bloco de código que aplique, confira e desfaça o exemplo. */
export function exampleProblems(text, root) {
  const { blocks } = splitBlocks(text)
  const versioned = new Set(versionedFiles(root))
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
 * Os e-mails da seed sem linha igual na tabela de contas (papel, e-mail e senha) e os das linhas da tabela que não
 * batem com nenhuma conta da seed, inclusive as de e-mail que a seed não cria.
 */
export function accountProblems(text, root) {
  const accounts = seedAccounts(root)
  const rows = accountRows(text)
  const matches = (account, row) =>
    row.email === account.email &&
    row.password === account.password &&
    row.role.split(/\s+/)[0] === ROLE_NAMES[account.role]
  const missing = accounts.filter((account) => !rows.some((row) => matches(account, row)))
  const wrong = rows.filter((row) => !accounts.some((account) => matches(account, row)))
  return [...new Set([...missing, ...wrong].map(({ email }) => email))]
}

/** O texto da parte `## <título>`, até o próximo título `##`. */
const partText = (text, title) => sectionsOf(text).find((section) => section.title === title)?.body ?? ''

/** O texto sem o código inline: cada trecho entre sequências iguais de crases, que o GitHub mostra como texto. */
const withoutInlineCode = (text) => text.replace(/(`+)[^`][\s\S]*?(?<!`)\1(?!`)/g, '')

/** `docs/incidentes.md`, se a parte "Registro de incidentes" não traz, fora de crases, um link Markdown para ele. */
export function incidentLinkProblems(text) {
  const link = /\[[^\]]*\]\(docs\/incidentes\.md\)/
  return link.test(withoutInlineCode(partText(text, 'Registro de incidentes'))) ? [] : [INCIDENTS]
}

/** Os trechos da subida manual que o texto traz. */
export function legacyProblems(text) {
  return snippetsIn(text, LEGACY)
}
