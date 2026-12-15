import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { onInterrupt } from './interrupt.mjs'
import { withTemporary } from './temporary.mjs'

const MODULES = fileURLToPath(new URL('../node_modules', import.meta.url))
export const TIMEOUT = 5 * 60 * 1000

/** Roda um executável JavaScript das ferramentas dos gates, identificado a partir de node_modules. */
export function runGateTool(script, args, options) {
  return runTool(process.execPath, [path.join(MODULES, script), ...args], options)
}

/** Encerra o processo e os que ele abriu, que estão todos no grupo dele. */
function killGroup({ pid }, signal = 'SIGKILL') {
  try {
    process.kill(-pid, signal)
  } catch (err) {
    // O grupo já terminou. O macOS responde EPERM quando só resta processo por recolher.
    if (!['ESRCH', 'EPERM'].includes(err.code)) throw err
  }
}

/**
 * Devolve código e saída. Falha quando a ferramenta não inicia ou não termina por conta própria. Quem sabe dizer que a
 * ferramenta parou passa o `signal` que a encerra. Sem ele, vale o tempo total. Com `grace`, o encerramento começa por
 * SIGTERM, que a ferramenta pode tratar para encerrar o que abriu, e só passa a SIGKILL depois desses milissegundos; na
 * interrupção, o desfazer seguinte espera a ferramenta terminar.
 */
export function runTool(command, args, { cwd, env, timeout = TIMEOUT, signal = AbortSignal.timeout(timeout), grace } = {}) {
  return new Promise((resolve, reject) => {
    // Num grupo próprio, porque o Vitest abre outros processos, que continuariam vivos sem ele.
    const child = spawn(command, args, { cwd, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    child.on('error', reject)
    if (!child.pid) return
    const closed = new Promise((done) => child.on('close', done))
    let stopped = false
    const kill = () => {
      stopped = true
      if (grace === undefined) return killGroup(child)
      killGroup(child, 'SIGTERM')
      const timer = setTimeout(() => killGroup(child), grace)
      return closed.finally(() => clearTimeout(timer))
    }
    signal.addEventListener('abort', kill)
    const forget = onInterrupt(kill)
    const output = { stdout: '', stderr: '' }
    for (const stream of ['stdout', 'stderr']) {
      child[stream].setEncoding('utf8').on('data', (chunk) => (output[stream] += chunk))
    }
    child.on('close', (code, killedBy) => {
      signal.removeEventListener('abort', kill)
      forget()
      if (!stopped && !killedBy) return resolve({ code, ...output })
      reject(new Error(`A ferramenta não terminou e foi encerrada por ${killedBy ?? 'SIGTERM'}.\n${output.stderr}`))
    })
  })
}

/**
 * Roda uma ferramenta que grava o resultado, em JSON, no arquivo que `run` recebe. Quem executa a configuração do
 * projeto não pode responder pela saída padrão, porque a configuração também escreve nela.
 */
export async function runToFile(run) {
  return withTemporary('saida', async (temporary) => {
    const file = path.join(temporary, 'resultado.json')
    const result = await run(file)
    if (!fs.existsSync(file)) {
      throw new Error(`A ferramenta saiu com código ${result.code} sem gravar o resultado.\n${result.stderr || result.stdout}`)
    }
    return { ...result, report: JSON.parse(fs.readFileSync(file, 'utf8')) }
  })
}

/** O código de saída sozinho não basta: erro sem violação apontada é ferramenta quebrada. */
export function requireExplained({ code, stdout, stderr }, violations) {
  if (code === 0 || violations.length > 0) return
  throw new Error(`A ferramenta saiu com código ${code} sem apontar violação.\n${stderr || stdout}`)
}

/** Ferramenta quebrada conta como falha de cada regra dela, apontando a configuração. */
export async function guard(rules, config, work) {
  try {
    return await work()
  } catch (err) {
    return { violations: rules.map((rule) => ({ rule, file: config })), details: `${config}: ${err?.message ?? err}` }
  }
}

/** Junta os resultados das verificações de uma mesma ferramenta. */
export function mergeResults(results) {
  return {
    violations: results.flatMap((result) => result.violations),
    details: results
      .map((result) => result.details)
      .filter(Boolean)
      .join('\n'),
  }
}
