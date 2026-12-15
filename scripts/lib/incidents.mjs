import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

/** Os caminhos de cada parte do harness. Caminho terminado em barra é pasta; os outros são arquivos. */
export const HARNESS_PARTS = {
  script: ['scripts/', 'package.json', 'docker-compose.yml'],
  gate: ['gates/'],
  hook: ['.githooks/', 'scripts/lib/git-hooks.mjs'],
  documentação: ['AGENTS.md', 'CLAUDE.md', 'docs/agent-guides/', 'gates/README.md', 'gates/exemplos/README.md'],
}

const FIELDS = ['Agente e etapa', 'Anotado em', 'O que aconteceu', 'Mudança no harness', 'Parte do harness', 'Commit']
const MINIMUM_ENTRIES = 3
const HASH = /^`([0-9a-f]{7,40})`$/i
/** O título de uma entrada: `## INC-`, dígitos e um resumo não vazio na mesma linha. */
const TITLE = /^## (INC-\d+)[ \t]+\S/

/** Se o valor é uma das partes do harness, sem aceitar propriedades herdadas como `constructor`. */
const isHarnessPart = (part) => Object.hasOwn(HARNESS_PARTS, part)

/**
 * Roda o Git sem as variáveis `GIT_*` herdadas, como `GIT_DIR` ou `GIT_INDEX_FILE` de um hook, que fariam a consulta
 * ler outro repositório ou outro índice que não o de `cwd`.
 */
function runGit(args, cwd) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
  return spawnSync('git', args, { cwd, encoding: 'utf8', env })
}

/**
 * As entradas do registro: cada seção `## INC-...`, com os campos `- **<rótulo>:** <valor>` até o próximo `##`. Uma
 * seção cujo título não tem ID numérico e resumo, como `## INC-NN <resumo>`, vem com `id` `undefined` e o título em `title`.
 * Um rótulo que aparece mais de uma vez na entrada fica com o primeiro valor em `fields` e entra em `repeated`.
 */
export function parseEntries(text) {
  return text
    .split(/^(?=## )/m)
    .filter((section) => section.startsWith('## INC-'))
    .map((section) => {
      const fields = Object.create(null)
      const repeated = new Set()
      for (const [, label, value] of section.matchAll(/^- \*\*([^*]+):\*\*(.*)$/gm)) {
        if (label in fields) repeated.add(label)
        else fields[label] = value.trim()
      }
      return { id: section.match(TITLE)?.[1], title: section.split('\n')[0], fields, repeated: [...repeated] }
    })
}

/** O hash do campo `Commit`, ou `undefined` quando o campo não tem exatamente um hash entre crases no formato. */
function hashOf(fields) {
  return fields.Commit?.match(HASH)?.[1]
}

/** Se o arquivo está num dos caminhos da parte do harness. */
function isInPart(file, part) {
  return HARNESS_PARTS[part].some((prefix) => (prefix.endsWith('/') ? file.startsWith(prefix) : file === prefix))
}

/** Os arquivos que o Git versiona em `root`, inclusive os do índice ainda sem commit. */
function versionedFiles(root, git) {
  return new Set(git(['ls-files', '-z'], root).stdout.split('\0').filter(Boolean))
}

/** O problema do caminho citado em `Anotado em`, ou `undefined` quando ele é versionado no Git e existe no disco. */
function diaryProblem(id, diary, root, versioned) {
  const normalized = path.posix.normalize(diary)
  if (path.isAbsolute(diary) || normalized.startsWith('../')) return `${id}: "Anotado em" cita ${diary}, fora do repositório`
  if (!versioned.has(normalized) || !fs.existsSync(path.join(root, normalized))) {
    return `${id}: "Anotado em" cita ${diary}, que não existe ou não é versionado no Git`
  }
  return undefined
}

/** Os problemas de formato do registro, cada um começando pelo ID da entrada ou por `registro`. */
export function formatProblems(text, root, git = runGit) {
  const parsed = parseEntries(text)
  const entries = parsed.filter(({ id }) => id)
  const problems = parsed
    .filter(({ id }) => !id)
    .map(({ title }) => `registro: título "${title}" fora do formato \`## INC-NN <resumo>\``)
  if (entries.length < MINIMUM_ENTRIES) {
    problems.push(`registro: tem ${entries.length} entradas, menos de ${MINIMUM_ENTRIES}`)
  }
  const versioned = versionedFiles(root, git)
  const seen = new Set()
  for (const { id, fields, repeated } of entries) {
    if (seen.has(id)) problems.push(`${id}: ID repetido`)
    seen.add(id)
    for (const label of repeated) problems.push(`${id}: campo "${label}" repetido; deixe um só`)
    for (const label of FIELDS.filter((label) => !fields[label])) {
      problems.push(`${id}: campo "${label}" ausente ou vazio`)
    }
    const part = fields['Parte do harness']
    if (part && !isHarnessPart(part)) {
      problems.push(`${id}: "Parte do harness" desconhecida: "${part}"; use ${Object.keys(HARNESS_PARTS).join(', ')}`)
    }
    if (fields.Commit && !hashOf(fields)) {
      problems.push(`${id}: "Commit" precisa de exatamente um hash entre crases, com 7 a 40 caracteres hexadecimais`)
    }
    const annotated = fields['Anotado em']
    const diaries = [...(annotated ?? '').matchAll(/`([^`]+)`/g)].map(([, diary]) => diary)
    if (annotated && !diaries.length) problems.push(`${id}: "Anotado em" sem caminho de diário entre crases`)
    problems.push(...diaries.map((diary) => diaryProblem(id, diary, root, versioned)).filter(Boolean))
  }
  return problems
}

/** O problema de histórico de uma entrada, ou `undefined` quando o commit existe, é de `HEAD` e mexe na parte. */
function commitProblem(id, hash, part, root, git) {
  const resolved = git(['rev-parse', '--verify', '--quiet', `${hash}^{commit}`], root)
  if (resolved.status !== 0) return `${id}: o hash ${hash} não resolve para um único commit`
  const commit = resolved.stdout.trim()
  if (git(['merge-base', '--is-ancestor', commit, 'HEAD'], root).status !== 0) {
    return `${id}: o commit ${hash} não é ancestral de HEAD`
  }
  const parents = git(['rev-list', '--parents', '-n', '1', commit], root).stdout.trim().split(' ').length - 1
  if (parents > 1) return `${id}: o commit ${hash} é de merge; cite o commit que fez a mudança`
  const files = git(['diff-tree', '-z', '--root', '--no-commit-id', '--name-only', '-r', commit], root)
    .stdout.split('\0')
    .filter(Boolean)
  if (!files.some((file) => isInPart(file, part))) return `${id}: o commit ${hash} não mexe na parte ${part}; arquivos do commit: ${files.join(', ')}`
  return undefined
}

/**
 * Os problemas de histórico do registro: cada hash no formato precisa ser um commit de `HEAD`, sem ser merge, que
 * mexe na parte declarada. Entradas com hash ou parte fora do formato, ou com rótulo repetido, ficam para
 * `formatProblems`: com dois valores, não há como saber qual conferir.
 */
export function historyProblems(text, root, git = runGit) {
  if (git(['rev-parse', '--is-shallow-repository'], root).stdout.trim() !== 'false') {
    return ['registro: o repositório é raso ou não pôde ser lido; a conferência do registro precisa do histórico completo do Git']
  }
  return parseEntries(text)
    .filter(({ id, repeated }) => id && !repeated.length)
    .map(({ id, fields }) => ({ id, hash: hashOf(fields), part: fields['Parte do harness'] }))
    .filter(({ hash, part }) => hash && isHarnessPart(part))
    .map(({ id, hash, part }) => commitProblem(id, hash, part, root, git))
    .filter(Boolean)
}
