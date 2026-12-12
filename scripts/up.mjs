import path from 'node:path'
import { compose, run, succeeds } from './lib/commands.mjs'
import { COPY_ROOT, ensureEnvFile, loadCopyConfig, processEnv } from './lib/copy-config.mjs'
import { prepareDependencies } from './lib/dependencies.mjs'

const MIN_NODE = [22, 12]

function step(message) {
  console.log(`\n> ${message}`)
}

function checkMachine() {
  if (process.platform === 'win32') {
    throw new Error('O Windows não é suportado. Rode dentro do WSL.')
  }
  const [major, minor] = process.versions.node.split('.').map(Number)
  if (major < MIN_NODE[0] || (major === MIN_NODE[0] && minor < MIN_NODE[1])) {
    throw new Error(`É preciso Node.js ${MIN_NODE.join('.')} ou mais novo. Esta máquina usa ${process.versions.node}.`)
  }
  if (!succeeds('docker', ['compose', 'version'])) {
    throw new Error('Falta o Docker com o comando `docker compose`.')
  }
  if (!succeeds('docker', ['version'])) {
    throw new Error('O Docker está instalado, mas não responde. Inicie o Docker e tente de novo.')
  }
}

function prepareDatabase(config) {
  compose(config.root, ['up', '-d', '--wait', 'db'])
  const bin = path.join(config.api.dir, 'node_modules/.bin')
  const options = { cwd: config.api.dir, env: processEnv(config.api.settings) }
  run(path.join(bin, 'prisma'), ['migrate', 'deploy'], options)
  run(path.join(bin, 'tsx'), ['prisma/seed.ts'], options)
}

function up() {
  step('Conferindo a máquina')
  checkMachine()

  step('Preparando a configuração')
  ensureEnvFile(COPY_ROOT)
  const config = loadCopyConfig()

  step('Conferindo as dependências')
  for (const { dir, settings } of [config.api, config.web]) {
    prepareDependencies(dir, { env: processEnv(settings) })
  }

  step('Preparando o banco')
  prepareDatabase(config)
}

try {
  up()
} catch (err) {
  console.error(`\nA subida parou: ${err.message}`)
  process.exitCode = 1
}
