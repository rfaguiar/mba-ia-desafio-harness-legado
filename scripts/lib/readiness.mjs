import fs from 'node:fs'
import net from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'
import util from 'node:util'

/** Repete `check` até ele valer ou o tempo acabar, e devolve se ele valeu. */
export async function waitFor(check, { timeoutMs, intervalMs = 100 }) {
  const deadline = Date.now() + timeoutMs
  while (!(await check())) {
    if (Date.now() >= deadline) return false
    await sleep(intervalMs)
  }
  return true
}

export async function responds(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) })
    return response.ok
  } catch {
    return false
  }
}

/** Texto do log, vazio enquanto ele não existe. Sai sem as cores, que dividem o texto quando o terminal as força. */
export function readLog(file) {
  return fs.existsSync(file) ? util.stripVTControlCharacters(fs.readFileSync(file, 'utf8')) : ''
}

export function logContains(file, text) {
  return readLog(file).includes(text)
}

const LOCAL_HOSTS = ['127.0.0.1', '::1']

/**
 * Tenta ocupar a porta em todas as interfaces e em cada endereço local, porque o macOS aceita os dois ao mesmo tempo.
 * Isso não basta: no Docker Desktop, a escuta dá certo numa porta que outro Postgres já atende. Por isso, a porta
 * que aceita conexão também conta como ocupada.
 */
export async function isPortFree(port) {
  for (const host of [undefined, ...LOCAL_HOSTS]) {
    if (!(await canListen(port, host))) return false
  }
  for (const host of LOCAL_HOSTS) {
    if (await acceptsConnection(port, host)) return false
  }
  return true
}

function acceptsConnection(port, host) {
  return new Promise((resolve) => {
    const socket = net.connect({ port: Number(port), host, timeout: 1000 })
    const finish = (accepted) => {
      socket.destroy()
      resolve(accepted)
    }
    socket.once('connect', () => finish(true))
    socket.once('timeout', () => finish(false))
    socket.once('error', () => finish(false))
  })
}

function canListen(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer()
    // Só este erro indica porta ocupada. Uma máquina sem IPv6, por exemplo, falha com outro código.
    server.once('error', (err) => resolve(err.code !== 'EADDRINUSE'))
    server.listen(port, host, () => server.close(() => resolve(true)))
  })
}
