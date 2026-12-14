import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { onInterrupt } from './interrupt.mjs'

/**
 * Roda `work` com uma pasta temporária, apagada no fim e na interrupção do comando. O caminho é o real: quando a pasta do sistema é um atalho, como
 * no macOS, as ferramentas devolvem o caminho real, e a comparação com o do atalho falharia.
 */
export async function withTemporary(name, work) {
  const directory = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `balcao-${name}-`)))
  // Um processo que acabou de ser encerrado ainda pode gravar nela, e por isso a nova tentativa.
  const remove = () => fs.rmSync(directory, { recursive: true, force: true, maxRetries: 5 })
  const forget = onInterrupt(remove)
  try {
    return await work(directory)
  } finally {
    forget()
    remove()
  }
}
