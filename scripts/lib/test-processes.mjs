import diagnosticsChannel from 'node:diagnostics_channel'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const children = []
const roots = []

// O Node publica aqui todo `spawn` deste processo. Assim o teste não precisa anotar o que inicia, nem o
// encerramento depende do registro da cópia.
diagnosticsChannel.subscribe('child_process', ({ process: child }) => children.push(child))

/** Cria a pasta temporária de uma cópia, com `root` e `stateDir`, que `cleanUp` remove. */
export function createTestCopy(prefix) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)))
  roots.push(root)
  return { root, stateDir: path.join(root, '.balcao') }
}

/**
 * Encerra os grupos que o teste iniciou e remove as pastas dele, mesmo que um encerramento falhe.
 * Não usa `stopProcess`: um defeito na função sob teste não pode deixar processos para trás.
 */
export function cleanUp() {
  const errors = []
  // Sem `pid`, o executável não existia e nada foi iniciado.
  const started = children.splice(0).filter(({ pid }) => pid)
  for (const { pid } of started) {
    attempt(errors, () => killGroup(pid))
  }
  for (const root of roots.splice(0)) {
    attempt(errors, () => fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 }))
  }
  if (errors.length > 0) throw new AggregateError(errors, 'A limpeza do teste falhou.')
}

function attempt(errors, action) {
  try {
    action()
  } catch (err) {
    errors.push(err)
  }
}

function killGroup(pgid) {
  try {
    process.kill(-pgid, 'SIGKILL')
  } catch (err) {
    if (err.code !== 'ESRCH') throw err
  }
}
