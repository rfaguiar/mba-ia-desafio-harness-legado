import path from 'node:path'
import { listSources } from './sources.mjs'
import { guard, requireExplained, TIMEOUT } from './tool.mjs'
import { runVitest } from './vitest-run.mjs'

const CONFIG = 'api/vitest.config.mts'
// Seis vezes o maior tempo padrão do Vitest, o de preparo (10 s). O teste que pede mais tempo aumenta esta espera.
const SILENCE = 60 * 1000

/**
 * A G3 pede que os testes rodem e passem, então cada arquivo do padrão precisa aparecer e passar. `silence` é quanto o
 * Vitest pode ficar sem avançar, e depois de `total` nenhuma rodada nova começa.
 */
export function check({ root, silence = SILENCE, total = TIMEOUT }) {
  return guard(['G3'], CONFIG, async () => {
    const rounds = await runRounds(path.join(root, 'api'), { silence, total })
    const last = rounds.at(-1)
    const seen = new Set(rounds.flatMap((round) => [...round.ended, ...round.running]).map(({ file }) => path.relative(root, file)))
    // Os arquivos do padrão fixo `api/src/**\/*.test.ts`, sem depender da configuração do Vitest.
    const missing = listSources(root, 'api/src').filter((file) => file.endsWith('.test.ts') && !seen.has(file))

    const problems = [...rounds.flatMap((round) => problemsOf(root, round)), ...problemsOfMissing(missing, last)]
    const violations = problems.map(({ file }) => ({ rule: 'G3', file }))
    const listed = problems.map(({ file, problem }) => `${file}: ${problem}`)
    if (!last.stalled) {
      requireExplained(last, violations)
      // Um arquivo que nem rodou não traz a causa: ela está no que o Vitest escreveu ao quebrar.
      const broke = last.code !== 0 && missing.length > 0
      if (broke) listed.unshift(`${CONFIG}: o Vitest saiu com código ${last.code}.\n${last.stderr || last.stdout}`)
    }
    return { violations, details: listed.join('\n') }
  })
}

/**
 * O arquivo que não termina prende um processo do Vitest, e os que esperavam por ele na fila não têm culpa. Eles rodam de
 * novo, sem os que já tiveram a vez, até que não falte nenhum ou que passe o tempo `total`.
 */
async function runRounds(api, { silence, total }) {
  const start = Date.now()
  const rounds = []
  const settled = new Set()
  let files = []
  for (;;) {
    const round = await runVitest(api, files, silence)
    rounds.push(round)
    const known = settled.size
    for (const { file } of [...round.ended, ...round.running]) settled.add(file)
    files = round.planned.filter((file) => !settled.has(file))
    // Sem nenhum arquivo novo, outra rodada pararia no mesmo lugar.
    const advanced = settled.size > known
    if (!round.stalled || files.length === 0 || !advanced || Date.now() - start >= total) return rounds
  }
}

/** O que a rodada mostrou de errado. Um erro de fora dos testes sem arquivo conhecido aponta a configuração. */
function problemsOf(root, { ended, running, errors }) {
  const found = [
    ...ended.filter(({ problem }) => problem),
    ...running.map(({ file, loaded }) => ({ file, problem: unfinished(loaded) })),
    ...errors.map(({ file, message }) => ({ file, problem: `erro fora dos testes: ${message}` })),
  ]
  return found.map(({ file, problem }) => ({ file: file ? path.relative(root, file) : CONFIG, problem }))
}

function unfinished(loaded) {
  const where = loaded ? 'um teste ou um preparo dele' : 'o carregamento dele, ou de um módulo que ele importa,'
  return `não terminou: ${where} prendeu o Vitest, que foi encerrado`
}

/** Se o Vitest parou sem nenhum arquivo rodando, a culpa é da configuração, e não dos arquivos que faltam. */
function problemsOfMissing(missing, { stalled, running }) {
  if (stalled && running.length === 0) {
    const waiting = missing.length > 0 ? ` Não rodaram: ${missing.join(', ')}.` : ''
    return [{ file: CONFIG, problem: `o Vitest parou fora dos testes, sem terminar.${waiting}` }]
  }
  const problem = stalled ? 'não rodou: esperava na fila, atrás dos que não terminaram' : 'não rodou'
  return missing.map((file) => ({ file, problem }))
}
