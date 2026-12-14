// Roda num processo à parte, dentro da parte: quem entende o `resolve.alias`, em qualquer forma, é o próprio Vite.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const entries = (alias = []) =>
  Array.isArray(alias) ? alias : Object.entries(alias).map(([find, replacement]) => ({ find, replacement }))

const serialize = ({ find, replacement }) => ({
  find: find instanceof RegExp ? [find.source, find.flags] : find,
  to: [replacement],
})

// O apelido pode depender do comando e do modo: valem os do servidor, os do build e os do Vitest.
const RUNS = [['serve', 'development'], ['build', 'production'], ['serve', 'test']]

async function main([resultFile, ...configs]) {
  const vite = await import(pathToFileURL(path.resolve('node_modules/vite/dist/node/index.js')).href)
  const sets = []
  // Os caminhos são resolvidos antes, porque a configuração pode trocar a pasta do processo.
  for (const configFile of configs.map((config) => path.resolve(config))) {
    for (const [command, mode] of RUNS) {
      const config = await vite.resolveConfig({ configFile, logLevel: 'silent' }, command, mode)
      // Só o Vitest usa o `test.alias`, e ele responde antes do geral.
      const aliases = mode === 'test' ? [entries(config.test?.alias), config.resolve.alias] : [config.resolve.alias]
      const context = `${configFile} ${command} ${mode}`
      const readsTsconfig = Boolean(config.resolve.tsconfigPaths)
      sets.push(...aliases.map((alias) => ({ context, root: config.root, readsTsconfig, entries: alias.map(serialize) })))
    }
  }
  fs.writeFileSync(resultFile, JSON.stringify(sets))
  process.exit(0)
}

await main(process.argv.slice(2))
