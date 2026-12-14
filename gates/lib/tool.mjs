import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const MODULES = fileURLToPath(new URL('../node_modules', import.meta.url))
const TIMEOUT = 5 * 60 * 1000

/** Roda um executável JavaScript das ferramentas dos gates, identificado a partir de node_modules. */
export function runGateTool(script, args, options) {
  return runTool(process.execPath, [path.join(MODULES, script), ...args], options)
}

/** Devolve código e saída. Falha quando a ferramenta não inicia ou não termina por conta própria. */
export function runTool(command, args, { cwd, env, timeout = TIMEOUT } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env, timeout, killSignal: 'SIGKILL', stdio: ['ignore', 'pipe', 'pipe'] })
    const output = { stdout: '', stderr: '' }
    for (const stream of ['stdout', 'stderr']) {
      child[stream].setEncoding('utf8').on('data', (chunk) => (output[stream] += chunk))
    }
    child.on('error', reject)
    child.on('close', (code, signal) => {
      if (!signal) return resolve({ code, ...output })
      reject(new Error(`A ferramenta não terminou e foi encerrada por ${signal}.\n${output.stderr}`))
    })
  })
}

/**
 * Roda uma ferramenta que grava o resultado, em JSON, no arquivo que `run` recebe. Quem executa a configuração do
 * projeto não pode responder pela saída padrão, porque a configuração também escreve nela.
 */
export async function runToFile(run) {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-saida-'))
  try {
    const file = path.join(temporary, 'resultado.json')
    const result = await run(file)
    if (!fs.existsSync(file)) {
      throw new Error(`A ferramenta saiu com código ${result.code} sem gravar o resultado.\n${result.stderr || result.stdout}`)
    }
    return { ...result, report: JSON.parse(fs.readFileSync(file, 'utf8')) }
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true })
  }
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
    return { violations: rules.map((rule) => ({ rule, file: config })), details: `${config}: ${err.message}` }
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
