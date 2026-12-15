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
const HASH = /^`([0-9a-f]{7,40})`$/

function runGit(args, cwd) {
  return spawnSync('git', args, { cwd, encoding: 'utf8' })
}

/** As entradas do registro: cada seção `## INC-...`, com os campos `- **<rótulo>:** <valor>` até o próximo `##`. */
export function parseEntries(text) {
  return text
    .split(/^(?=## )/m)
    .filter((section) => section.startsWith('## INC-'))
    .map((section) => {
      const fields = {}
      for (const [, label, value] of section.matchAll(/^- \*\*([^*]+):\*\*(.*)$/gm)) fields[label] = value.trim()
      return { id: section.match(/^## (INC-\S+)/)[1], fields }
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

/** Os problemas de formato do registro, cada um começando pelo ID da entrada ou por `registro`. */
export function formatProblems(text, root) {
  const entries = parseEntries(text)
  const problems = []
  if (entries.length < MINIMUM_ENTRIES) {
    problems.push(`registro: tem ${entries.length} entradas, menos de três`)
  }
  const seen = new Set()
  for (const { id, fields } of entries) {
    if (seen.has(id)) problems.push(`${id}: ID repetido`)
    seen.add(id)
    for (const label of FIELDS.filter((label) => !fields[label])) {
      problems.push(`${id}: campo "${label}" ausente ou vazio`)
    }
    const part = fields['Parte do harness']
    if (part && !(part in HARNESS_PARTS)) {
      problems.push(`${id}: "Parte do harness" desconhecida: "${part}"; use ${Object.keys(HARNESS_PARTS).join(', ')}`)
    }
    if (fields.Commit && !hashOf(fields)) {
      problems.push(`${id}: "Commit" precisa de exatamente um hash entre crases, com 7 a 40 caracteres hexadecimais`)
    }
    const diaries = [...(fields['Anotado em'] ?? '').matchAll(/`([^`]+)`/g)].map(([, diary]) => diary)
    for (const diary of diaries.filter((diary) => !fs.existsSync(path.join(root, diary)))) {
      problems.push(`${id}: "Anotado em" cita ${diary}, que não existe`)
    }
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
  const files = git(['diff-tree', '--root', '--no-commit-id', '--name-only', '-r', commit], root)
    .stdout.split('\n')
    .filter(Boolean)
  if (!files.some((file) => isInPart(file, part))) return `${id}: o commit ${hash} não mexe na parte ${part}; arquivos do commit: ${files.join(', ')}`
  return undefined
}

/**
 * Os problemas de histórico do registro: cada hash no formato precisa ser um commit de `HEAD`, sem ser merge, que
 * mexe na parte declarada. Entradas com hash ou parte fora do formato ficam para `formatProblems`.
 */
export function historyProblems(text, root, git = runGit) {
  if (git(['rev-parse', '--is-shallow-repository'], root).stdout.trim() !== 'false') {
    return ['registro: o repositório é raso ou não pôde ser lido; a conferência do registro precisa do histórico completo do Git']
  }
  return parseEntries(text)
    .filter(({ fields }) => hashOf(fields) && fields['Parte do harness'] in HARNESS_PARTS)
    .map(({ id, fields }) => commitProblem(id, hashOf(fields), fields['Parte do harness'], root, git))
    .filter(Boolean)
}
