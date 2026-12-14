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

async function main([resultFile, ...configs]) {
  const vite = await import(pathToFileURL(path.resolve('node_modules/vite/dist/node/index.js')).href)
  const sets = []
  // O apelido pode depender do comando: valem os do servidor e os do build.
  // Os caminhos são resolvidos antes, porque a configuração pode trocar a pasta do processo.
  for (const configFile of configs.map((config) => path.resolve(config))) {
    for (const [command, mode] of [['serve', 'development'], ['build', 'production']]) {
      const config = await vite.resolveConfig({ configFile, logLevel: 'silent' }, command, mode)
      for (const alias of [config.resolve.alias, entries(config.test?.alias)]) {
        sets.push({ root: config.root, entries: alias.map(serialize) })
      }
    }
  }
  fs.writeFileSync(resultFile, JSON.stringify(sets))
  process.exit(0)
}

await main(process.argv.slice(2))
