import fs from 'node:fs'
import path from 'node:path'
import { isPortFree } from './readiness.mjs'

/** A primeira cópia da máquina fica com os endereços de sempre, e as seguintes com as portas acima deles. */
export const PORT_STARTS = { api: 4000, web: 5173, db: 5432 }
const PORT_RANGE = 100

/** Portas guardadas pela cópia. Arquivo ausente ou ilegível equivale a uma primeira subida. */
export function readPorts(stateDir) {
  let saved
  try {
    saved = JSON.parse(fs.readFileSync(portsFile(stateDir), 'utf8'))
  } catch {
    return {}
  }
  return Object.fromEntries(
    Object.keys(PORT_STARTS)
      .filter((name) => Number.isInteger(saved?.[name]))
      .map((name) => [name, saved[name]]),
  )
}

/**
 * Escolhe e guarda a porta de cada serviço de `names`. A porta de `inUse`, ocupada por esta mesma cópia, é mantida.
 * Depois dela vale a guardada, se estiver livre, e só então a primeira livre da faixa. Devolve todas as guardadas.
 */
export async function choosePorts(copy, names, { inUse = {}, starts = PORT_STARTS, range = PORT_RANGE } = {}) {
  const saved = readPorts(copy.stateDir)
  const others = Object.entries(saved).filter(([name]) => !names.includes(name))
  const taken = new Set(others.map(([, port]) => port))
  const chosen = {}
  for (const name of names) {
    const inRange = Array.from({ length: range }, (_, i) => starts[name] + i)
    chosen[name] = inUse[name] ?? (await firstFree([saved[name], ...inRange], taken))
    if (chosen[name] === undefined) {
      throw new Error(`nenhuma porta livre para o serviço ${name} entre ${inRange[0]} e ${inRange.at(-1)}.`)
    }
    taken.add(chosen[name])
  }

  const ports = { ...saved, ...chosen }
  fs.mkdirSync(copy.stateDir, { recursive: true })
  fs.writeFileSync(portsFile(copy.stateDir), JSON.stringify(ports, null, 2))
  return ports
}

async function firstFree(candidates, taken) {
  for (const port of candidates) {
    if (port !== undefined && !taken.has(port) && (await isPortFree(port))) return port
  }
}

function portsFile(stateDir) {
  return path.join(stateDir, 'ports.json')
}
