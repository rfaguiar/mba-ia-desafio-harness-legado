import fs from 'node:fs'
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
