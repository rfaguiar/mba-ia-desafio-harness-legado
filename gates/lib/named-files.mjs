// Arquivos que a ferramenta dá como usados só pelo nome. Aqui cada um só vale com um sinal de uso.
import path from 'node:path'
import { aliasTargets, findFile, loadAliases } from './aliases.mjs'
import { mockedModule } from './conventions.mjs'
import { globReads } from './glob-reads.mjs'
import { readLiterals } from './literals.mjs'
import { readManifest } from './manifest.mjs'
import { isBuilt, listSources } from './sources.mjs'
import { guard } from './tool.mjs'

const BENCHMARK = /\.bench\.[cm]?[jt]sx?$/

/** Os arquivos que um código da parte carrega pelo caminho escrito nele, direto ou por apelido. */
function citedBy(root, aliases, part, from) {
  return readLiterals(root, from).flatMap((literal) => {
    const written = literal.replace(/[?#].*$/, '')
    const folder = written.startsWith('/') ? part : path.posix.dirname(from)
    const direct = /^[./]/.test(written) ? [path.posix.join(folder, written)] : []
    return [...direct, ...aliasTargets(aliases, from, literal)].map((target) => findFile(root, target))
  })
}

/** Os arquivos que outro arquivo da parte carrega. */
function citedFiles(root, aliases, part) {
  const sources = listSources(root, part).filter((file) => !isBuilt(file))
  const globs = globReads(root, aliases, part)
  const globbed = sources.filter((file) => globs.some(({ loads }) => loads(file)))
  return new Set([...globbed, ...sources.flatMap((from) => citedBy(root, aliases, part, from).filter((file) => file !== from))])
}

/** O arquivo tem um destes nomes, e nenhum script nem módulo trocado mostra o uso dele. */
function isUnsigned(root, part, file, commands) {
  if (file === `${part}/server.js`) return !/\bserver\b/.test(commands)
  if (BENCHMARK.test(file)) return !/\bbench\b/.test(commands)
  return file.includes('/__mocks__/') && !mockedModule(root, part, file)
}

export function checkNamedFiles(root, part) {
  return guard(['G10'], `${part}/package.json`, async () => {
    const commands = Object.values(readManifest(root, part).scripts ?? {}).join('\n')
    const unsigned = listSources(root, part).filter((file) => isUnsigned(root, part, file, commands))
    const cited = unsigned.length > 0 ? citedFiles(root, await loadAliases(root), part) : new Set()
    const unused = unsigned.filter((file) => !cited.has(file))
    return {
      violations: unused.map((file) => ({ rule: 'G10', file })),
      details: unused.map((file) => `${file} sem uso: só o nome o liga a uma ferramenta`).join('\n'),
    }
  })
}
