// Arquivos que a ferramenta dá como usados só pelo nome. Aqui cada um só vale com um sinal de uso.
import path from 'node:path'
import { findFile } from './aliases.mjs'
import { mockedModule } from './conventions.mjs'
import { readLiterals } from './literals.mjs'
import { readManifest } from './manifest.mjs'
import { listSources } from './sources.mjs'
import { guard } from './tool.mjs'

const BENCHMARK = /\.bench\.[cm]?[jt]sx?$/

/** Um código da parte escreve o caminho relativo do arquivo. */
function isCited(root, part, file) {
  return listSources(root, part)
    .filter((from) => from !== file && !from.startsWith(`${part}/dist/`))
    .some((from) =>
      readLiterals(root, from).some(
        (literal) => literal.startsWith('.') && findFile(root, path.posix.join(path.posix.dirname(from), literal)) === file,
      ),
    )
}

/** O arquivo tem um destes nomes, e nenhum script, módulo trocado ou código mostra o uso dele. */
function isUnused(root, part, file, commands) {
  let signed
  if (file === `${part}/server.js`) signed = /\bserver\b/.test(commands)
  else if (BENCHMARK.test(file)) signed = /\bbench\b/.test(commands)
  else if (file.includes('/__mocks__/')) signed = Boolean(mockedModule(root, part, file))
  else return false
  return !signed && !isCited(root, part, file)
}

export function checkNamedFiles(root, part) {
  return guard(['G10'], `${part}/package.json`, async () => {
    const commands = Object.values(readManifest(root, part).scripts ?? {}).join('\n')
    const unused = listSources(root, part).filter((file) => isUnused(root, part, file, commands))
    return {
      violations: unused.map((file) => ({ rule: 'G10', file })),
      details: unused.map((file) => `${file} sem uso: só o nome o liga a uma ferramenta`).join('\n'),
    }
  })
}
