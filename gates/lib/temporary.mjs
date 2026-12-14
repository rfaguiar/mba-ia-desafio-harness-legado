import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/**
 * Roda `work` com uma pasta temporária, apagada no fim. O caminho é o real: quando a pasta do sistema é um atalho, como
 * no macOS, as ferramentas devolvem o caminho real, e a comparação com o do atalho falharia.
 */
export async function withTemporary(name, work) {
  const directory = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `balcao-${name}-`)))
  try {
    return await work(directory)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
}
