import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { setImmediate as nextTurn } from 'node:timers/promises'
import { processEnv } from './copy-config.mjs'
import { PortTakenError } from './ports.mjs'
import { findProcesses, hasExited, logPath, registeredProcess, startProcess } from './processes.mjs'
import { isPortFree, logContains, responds, waitFor } from './readiness.mjs'

const READY_TIMEOUT_MS = 60_000
// Folga para uma recarga em curso ou para a API reabrir a conexão com o banco.
const HEALTHY_TIMEOUT_MS = 5_000
const LOG_TAIL_LINES = 20

/** Os três processos da cópia, na ordem em que sobem, e como saber se cada um está pronto. */
export function describeServices(config) {
  const { api, web } = config
  return [
    {
      name: 'api',
      ...watchedScript(api, 'src/main.ts'),
      port: api.port,
      responds: () => announcesAndResponds(config, 'api', 'API rodando', `${api.url}/api/health`),
    },
    {
      name: 'worker',
      ...watchedScript(api, 'src/jobs/triage-worker.ts'),
      responds: () => logContains(logPath(config, 'worker'), 'worker de triagem rodando'),
    },
    {
      name: 'web',
      part: web,
      command: localBin(web, 'vite'),
      // Prevalece sobre a porta de web/vite.config.ts. Com `strictPort`, o Vite falha em vez de trocar de porta.
      args: ['--port', web.port],
      script: localBin(web, 'vite'),
      processCount: 1,
      port: web.port,
      responds: () => announcesAndResponds(config, 'web', 'Local:', web.url),
    },
  ]
}

/**
 * A resposta na porta não basta: entre a escolha e o início, outra cópia pode tomá-la e responder no lugar. Por
 * isso, o log do próprio processo também precisa dizer que ele passou a atender.
 */
async function announcesAndResponds(copy, name, announcement, url) {
  return logContains(logPath(copy, name), announcement) && (await responds(url))
}

/** A API e o Vite dizem no log que não conseguiram a porta. */
function lostPort(copy, { name, port }) {
  if (!port) return false
  const taken = new RegExp(`EADDRINUSE: address already in use \\S*:${port}\\b|Port ${port} is already in use`)
  const logFile = logPath(copy, name)
  return fs.existsSync(logFile) && taken.test(fs.readFileSync(logFile, 'utf8'))
}

/** Vale quando o processo está no ar, pronto e com a configuração atual, e a subida pode mantê-lo. */
export async function isUpToDate(config, service) {
  if (findProcesses(config, service.name).length === 0) return false
  if (registeredProcess(config, service.name).fingerprint !== fingerprintOf(service)) return false
  return waitFor(() => isReady(config, service), { timeoutMs: HEALTHY_TIMEOUT_MS })
}

/** Precisa vir antes de iniciar: outra API no mesmo endereço também passaria no teste de prontidão. */
export async function assertPortFree({ name, port }) {
  if (!port) return
  if (await isPortFree(port)) return
  throw new PortTakenError(name, port)
}

export function startService(config, service) {
  const { name, part, command, args } = service
  startProcess(config, {
    name,
    command,
    args,
    cwd: part.dir,
    env: processEnv(part.settings),
    fingerprint: fingerprintOf(service),
  })
}

export async function waitUntilReady(config, service) {
  let ready = false
  const settled = await waitFor(
    async () => {
      ready = await isReady(config, service)
      return ready || lostPort(config, service) || hasExited(config, service.name)
    },
    { timeoutMs: READY_TIMEOUT_MS },
  )
  if (ready) return
  if (lostPort(config, service)) throw new PortTakenError(service.name, service.port)

  // O erro de um executável ausente só chega ao log na próxima volta do event loop.
  await nextTurn()
  const reason = settled ? 'encerrou antes de ficar pronto' : `não ficou pronto em ${READY_TIMEOUT_MS / 1000} segundos`
  const logFile = logPath(config, service.name)
  const tail = fs.readFileSync(logFile, 'utf8').trimEnd().split('\n').slice(-LOG_TAIL_LINES).join('\n')
  throw new Error(
    `o processo ${service.name} ${reason}.\n` +
      `Log: ${logFile}\n\n${tail}\n\nO que já subiu continua no ar. Use \`npm run down\` para encerrar.`,
  )
}

/** O `tsx watch` observa num processo e executa o script em outro: sem um dos dois, o serviço está quebrado. */
async function isReady(config, { name, script, processCount, responds }) {
  const running = findProcesses(config, name).filter(({ command }) => command.includes(script))
  return running.length >= processCount && (await responds())
}

function watchedScript(part, script) {
  return {
    part,
    command: localBin(part, 'tsx'),
    args: ['watch', '--clear-screen=false', script],
    script,
    processCount: 2,
  }
}

function localBin(part, name) {
  return path.join(part.dir, 'node_modules/.bin', name)
}

function fingerprintOf({ command, args, part }) {
  return crypto.createHash('sha256').update(JSON.stringify([command, args, part.settings])).digest('hex')
}
