import fs from 'node:fs'
import net from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'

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

export function logContains(file, text) {
  return fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes(text)
}

/** Tenta ocupar a porta em todas as interfaces e em cada endereço local, porque o macOS aceita os dois ao mesmo tempo. */
export async function isPortFree(port) {
  for (const host of [undefined, '127.0.0.1', '::1']) {
    if (!(await canListen(port, host))) return false
  }
  return true
}

function canListen(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer()
    // Só este erro indica porta ocupada. Uma máquina sem IPv6, por exemplo, falha com outro código.
    server.once('error', (err) => resolve(err.code !== 'EADDRINUSE'))
    server.listen(port, host, () => server.close(() => resolve(true)))
  })
}
