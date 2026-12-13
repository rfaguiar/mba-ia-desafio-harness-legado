import fs from 'node:fs'
import path from 'node:path'
import { isPortFree } from './readiness.mjs'

/** A primeira cópia da máquina fica com os endereços de sempre, e as seguintes com as portas acima deles. */
export const PORT_STARTS = { api: 4000, web: 5173, db: 5432 }
const PORT_RANGE = 100
const PORT_ATTEMPTS = 3
/** Recusadas pelo `fetch` do Node e pelos navegadores ("bad port"). Das faixas acima, só esta. */
const BLOCKED_PORTS = [4045]

/** A porta de um serviço está com quem não é desta cópia, e a subida pode tentar outra. */
export class PortTakenError extends Error {
  constructor(service, port, message) {
    super(
      message ??
        `a porta ${port}, do serviço ${service}, está ocupada por um programa que não é desta cópia. ` +
          'Nada de fora foi encerrado. Libere a porta e rode `npm run up` de novo.',
    )
    this.port = Number(port)
  }
}

/**
 * Devolve como repetir uma etapa quando a porta é tomada entre a escolha e o início. A etapa recebe as portas
 * a evitar, e o limite de tentativas vale para a subida inteira.
 */
export function createPortRetry(attempts = PORT_ATTEMPTS) {
  let taken = 0
  return async function retry(step) {
    const avoid = []
    for (;;) {
      try {
        return await step(avoid)
      } catch (err) {
        if (!(err instanceof PortTakenError) || ++taken >= attempts) throw err
        console.log(`A porta ${err.port} foi tomada por outro programa. Tentando outra.`)
        avoid.push(err.port)
      }
    }
  }
}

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
      .filter((name) => isPortNumber(saved?.[name]))
      .map((name) => [name, saved[name]]),
  )
}

/**
 * Escolhe e guarda a porta de cada serviço de `names`. A porta de `inUse`, ocupada por esta mesma cópia, é mantida.
 * Depois dela vale a guardada, se estiver livre, e só então a primeira livre da faixa. As de `avoid`, tomadas nesta
 * subida, e as bloqueadas ficam de fora. Devolve todas as guardadas.
 */
export async function choosePorts(copy, names, options = {}) {
  const { inUse = {}, avoid = [], starts = PORT_STARTS, range = PORT_RANGE } = options
  const saved = readPorts(copy.stateDir)
  const others = Object.entries(saved).filter(([name]) => !names.includes(name))
  const excluded = [...BLOCKED_PORTS, ...avoid]
  const taken = new Set([...others.map(([, port]) => port), ...excluded])
  const chosen = {}
  for (const name of names) {
    const inRange = Array.from({ length: range }, (_, i) => starts[name] + i)
    const kept = excluded.includes(inUse[name]) ? undefined : inUse[name]
    chosen[name] = kept ?? (await firstFree([saved[name], ...inRange], taken))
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

function isPortNumber(value) {
  return Number.isInteger(value) && value >= 1 && value <= 65_535
}

async function firstFree(candidates, taken) {
  for (const port of candidates) {
    if (port !== undefined && !taken.has(port) && (await isPortFree(port))) return port
  }
}

function portsFile(stateDir) {
  return path.join(stateDir, 'ports.json')
}
