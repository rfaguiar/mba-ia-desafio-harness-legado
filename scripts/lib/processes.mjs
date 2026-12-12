import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { waitFor } from './readiness.mjs'

// O `ps` troca letras acentuadas do caminho por `?` quando o terminal não define um locale UTF-8.
const PS_LOCALE = process.platform === 'darwin' ? 'en_US.UTF-8' : 'C.UTF-8'

const KILL_TIMEOUT_MS = 10_000

/**
 * Inicia um processo em segundo plano, em um grupo próprio, e o registra.
 * `copy` traz `root` e `stateDir`, como em `loadCopyConfig`.
 */
export function startProcess(copy, { name, command, args, cwd, env, fingerprint }) {
  const logFile = logPath(copy, name)
  fs.mkdirSync(path.dirname(logFile), { recursive: true })
  const log = fs.openSync(logFile, 'w')
  const child = spawn(command, args, { cwd, env, detached: true, stdio: ['ignore', log, log] })
  fs.closeSync(log)
  // Sem este ouvinte, um executável ausente derrubaria a subida antes da mensagem de erro dela.
  child.on('error', (err) => fs.appendFileSync(logFile, `${err.message}\n`))
  child.unref()

  if (child.pid) updateRegistry(copy, (registry) => ({ ...registry, [name]: { pgid: child.pid, fingerprint } }))
  return { pgid: child.pid, logFile }
}

export function logPath(copy, name) {
  return path.join(copy.stateDir, 'logs', `${name}.log`)
}

export function registeredProcess(copy, name) {
  return readRegistry(copy)[name]
}

/**
 * Processos vivos do grupo registrado, ou nenhum quando o grupo não é da cópia:
 * o sistema pode ter dado o número de um processo morto a outro programa.
 */
export function findProcesses(copy, name) {
  const group = registeredGroup(copy, name)
  return group.some(({ command }) => belongsToCopy(copy, command)) ? group : []
}

/**
 * Vale quando nada resta do grupo recém-iniciado. Não olha o comando, que ainda pode estar em troca
 * logo depois do início: o número do grupo já é definitivo.
 */
export function hasExited(copy, name) {
  return registeredGroup(copy, name).length === 0
}

function registeredGroup(copy, name) {
  const pgid = registeredProcess(copy, name)?.pgid
  if (!Number.isInteger(pgid) || pgid <= 1) return []
  return listGroup(pgid)
}

function listGroup(pgid) {
  return listProcesses().filter((candidate) => candidate.pgid === pgid)
}

/**
 * Pede o término ao grupo, espera e só então força. Processo de fora da cópia nunca recebe sinal.
 * A origem é conferida uma vez, antes do primeiro sinal: quem a identifica pode sair antes dos demais, e o
 * sistema não reutiliza o número de um grupo que ainda tem processo vivo.
 */
export async function stopProcess(copy, name, { graceMs = 10_000 } = {}) {
  const [member] = findProcesses(copy, name)
  if (member && !(await endGroup(member.pgid, graceMs))) {
    throw new Error(`Não foi possível encerrar o processo ${name}.`)
  }
  updateRegistry(copy, ({ [name]: _stopped, ...others }) => others)
}

async function endGroup(pgid, graceMs) {
  const attempts = [
    ['SIGTERM', graceMs],
    ['SIGKILL', KILL_TIMEOUT_MS],
  ]
  for (const [signal, timeoutMs] of attempts) {
    signalGroup(pgid, signal)
    if (await waitFor(() => listGroup(pgid).length === 0, { timeoutMs })) return true
  }
  return false
}

function signalGroup(pgid, signal) {
  try {
    process.kill(-pgid, signal)
  } catch (err) {
    if (err.code !== 'ESRCH') throw err
  }
}

/** Compara com as pastas de executáveis porque outra cópia pode morar dentro desta, em `.claude/worktrees/`. */
function belongsToCopy(copy, command) {
  return ['api', 'web'].some((part) => command.includes(path.join(copy.root, part, 'node_modules') + path.sep))
}

function listProcesses() {
  const { stdout, error, status, signal } = spawnSync('ps', ['-A', '-ww', '-o', 'pid=,pgid=,stat=,command='], {
    encoding: 'utf8',
    env: { ...process.env, LC_ALL: PS_LOCALE },
    maxBuffer: 64 * 1024 * 1024,
  })
  if (error) throw new Error(`Não foi possível listar os processos: ${error.message}`)
  if (status !== 0) throw new Error(`Não foi possível listar os processos: o ps terminou com ${signal ?? status}.`)

  return stdout
    .split('\n')
    .map((line) => line.match(/^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/))
    .filter((match) => match && !match[3].startsWith('Z'))
    .map(([, pid, pgid, , command]) => ({ pid: Number(pid), pgid: Number(pgid), command }))
}

function registryPath(copy) {
  return path.join(copy.stateDir, 'processes.json')
}

function readRegistry(copy) {
  const file = registryPath(copy)
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}
}

function updateRegistry(copy, change) {
  const file = registryPath(copy)
  const registry = change(readRegistry(copy))
  fs.mkdirSync(copy.stateDir, { recursive: true })
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(registry, null, 2))
  fs.renameSync(`${file}.tmp`, file)
}
