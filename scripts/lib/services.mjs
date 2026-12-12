import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { processEnv } from './copy-config.mjs'
import { findProcesses, logPath, startProcess } from './processes.mjs'
import { logContains, responds, waitFor } from './readiness.mjs'

const READY_TIMEOUT_MS = 60_000
const LOG_TAIL_LINES = 20

/** Os três processos da cópia, na ordem em que sobem, e como saber se cada um está pronto. */
export function describeServices(config) {
  const { api, web } = config
  return [
    {
      name: 'api',
      ...watchedScript(api, 'src/main.ts'),
      responds: () => responds(`${api.url}/api/health`),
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
      args: [],
      script: localBin(web, 'vite'),
      processCount: 1,
      responds: () => responds(web.url),
    },
  ]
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
  if (await waitFor(() => isReady(config, service), { timeoutMs: READY_TIMEOUT_MS })) return

  const logFile = logPath(config, service.name)
  const tail = fs.readFileSync(logFile, 'utf8').trimEnd().split('\n').slice(-LOG_TAIL_LINES).join('\n')
  throw new Error(
    `o processo ${service.name} não ficou pronto em ${READY_TIMEOUT_MS / 1000} segundos.\n` +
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
