import fs from 'node:fs'
import path from 'node:path'

// Nome gravado por api/src/services/attachment-service.ts: UUID v4 e a extensão do arquivo original.
const STORED_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}(\.[^.]*)?$/

/** Apaga só o que a API gravou: um UPLOAD_DIR apontado para o lugar errado não pode custar outros arquivos. */
export function wipeAttachments(uploadDir) {
  if (!fs.existsSync(uploadDir)) return
  for (const entry of fs.readdirSync(uploadDir, { withFileTypes: true })) {
    if (entry.isFile() && STORED_NAME.test(entry.name)) fs.rmSync(path.join(uploadDir, entry.name))
  }
  if (fs.readdirSync(uploadDir).length === 0) fs.rmdirSync(uploadDir)
}
