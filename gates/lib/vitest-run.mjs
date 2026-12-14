// Uma rodada do Vitest, acompanhada pelo que o reporter dos gates grava.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { withTemporary } from './temporary.mjs'
import { runTool, TIMEOUT } from './tool.mjs'

const REPORTER = fileURLToPath(new URL('vitest-progress.mjs', import.meta.url))
const TICK = 500

/**
 * O que a rodada fez até agora: os arquivos que o Vitest vai rodar (`planned`), os que começaram e não terminaram
 * (`running`, com o tempo que o Vitest dá aos testes deles), os que terminaram (`ended`, com o problema, se houver) e os
 * erros de fora dos testes. A chave é o módulo, porque um arquivo roda uma vez em cada projeto do Vitest.
 */
function readProgress(progressFile) {
  const progress = { planned: [], running: new Map(), ended: new Map(), errors: [] }
  for (const line of fs.readFileSync(progressFile, 'utf8').split('\n').filter(Boolean)) {
    const { planned, started, loaded, ended, file, wait, problem, errors } = JSON.parse(line)
    if (planned) progress.planned = planned
    if (started) progress.running.set(started, { file, loaded: false, wait: 0 })
    if (loaded) progress.running.set(loaded, { file, loaded: true, wait: wait ?? TIMEOUT })
    if (ended) {
      progress.running.delete(ended)
      progress.ended.set(ended, { file, problem })
    }
    if (errors) progress.errors = errors
  }
  return { ...progress, running: [...progress.running.values()], ended: [...progress.ended.values()] }
}

/** Avisa quando o arquivo passa `silence` sem crescer, ou mais, se o Vitest deu mais tempo a um teste em andamento. */
function watchSilence(file, silence) {
  const controller = new AbortController()
  let size = 0
  let quiet = 0
  // Conta as voltas, e não o relógio, para que a máquina suspensa não pareça um travamento.
  const timer = setInterval(() => {
    const current = fs.statSync(file).size
    quiet = current === size ? quiet + TICK : 0
    size = current
    if (quiet < silence) return
    // O dobro, porque o tempo do teste vence antes de o Vitest anunciar o resultado.
    const waits = readProgress(file).running.map(({ wait }) => 2 * wait)
    if (quiet >= Math.min(TIMEOUT, Math.max(silence, ...waits))) controller.abort()
  }, TICK)
  return { signal: controller.signal, stop: () => clearInterval(timer) }
}

/** Roda os testes da API, ou só os de `files`. `stalled` diz que o Vitest parou de avançar e foi encerrado. */
export function runVitest(api, files, silence) {
  return withTemporary('g3', async (temporary) => {
    const progressFile = path.join(temporary, 'andamento.jsonl')
    fs.writeFileSync(progressFile, '')
    // O Vitest não apaga a pasta temporária dele quando é encerrado. Dentro da nossa, ela some junto.
    const system = path.join(temporary, 'sistema')
    fs.mkdirSync(system)
    const vitest = path.join(api, 'node_modules/vitest/vitest.mjs')
    // O reporter padrão é o que mostra por que o Vitest quebrou.
    const reporters = ['default', REPORTER].map((reporter) => `--reporter=${reporter}`)
    // O comando não altera o repositório: sem `--update=none`, o snapshot que falta é gravado, até dentro do teste,
    // e passa sem comparar nada.
    const readOnly = ['--update=none', '--coverage.enabled=false', `--attachmentsDir=${path.join(temporary, 'anexos')}`]
    const env = { ...process.env, TMPDIR: system, BALCAO_G3_PROGRESS: progressFile }
    const { signal, stop } = watchSilence(progressFile, silence)
    try {
      const result = await runTool(process.execPath, [vitest, 'run', ...readOnly, ...reporters, ...files], { cwd: api, env, signal })
      return { ...result, ...readProgress(progressFile), stalled: false }
    } catch (err) {
      if (!signal.aborted) throw err
      return { ...readProgress(progressFile), stalled: true }
    } finally {
      stop()
    }
  })
}
