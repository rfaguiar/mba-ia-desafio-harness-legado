const SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP']
const pending = new Set()

/** Desfaz o que está em andamento, do mais novo para o mais antigo, e encerra pelo mesmo sinal, que define a saída. */
function interrupt(signal) {
  for (const undo of [...pending].reverse()) {
    try {
      undo()
    } catch (err) {
      // O que não se desfaz não impede o resto nem a saída.
      console.error(err.message)
    }
  }
  for (const name of SIGNALS) process.removeListener(name, interrupt)
  process.kill(process.pid, signal)
}

/** Registra o que desfazer se o comando for interrompido. Devolve a função que cancela o registro. */
export function onInterrupt(undo) {
  if (pending.size === 0) for (const name of SIGNALS) process.on(name, interrupt)
  pending.add(undo)
  return () => {
    pending.delete(undo)
    if (pending.size === 0) for (const name of SIGNALS) process.removeListener(name, interrupt)
  }
}
