// Roda num processo à parte, dentro da parte: quem entende o `resolve.alias`, em qualquer forma, é o próprio Vite.
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const MARK = 'balcao-aliases:'

const entries = (alias = []) =>
  Array.isArray(alias) ? alias : Object.entries(alias).map(([find, replacement]) => ({ find, replacement }))

const serialize = ({ find, replacement }) => ({
  find: find instanceof RegExp ? [find.source, find.flags] : find,
  to: [replacement],
})

async function main(configs) {
  const vite = await import(pathToFileURL(path.resolve('node_modules/vite/dist/node/index.js')).href)
  const sets = []
  // O apelido pode depender do comando: valem os do servidor e os do build.
  for (const configFile of configs) {
    for (const [command, mode] of [['serve', 'development'], ['build', 'production']]) {
      const config = await vite.resolveConfig({ configFile: path.resolve(configFile), logLevel: 'silent' }, command, mode)
      for (const alias of [config.resolve.alias, entries(config.test?.alias)]) {
        sets.push({ root: config.root, entries: alias.map(serialize) })
      }
    }
  }
  process.stdout.write(`\n${MARK}${JSON.stringify(sets)}\n`, () => process.exit(0))
}

if (import.meta.filename === process.argv[1]) await main(process.argv.slice(2))
