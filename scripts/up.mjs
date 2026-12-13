import path from 'node:path'
import { compose, isContainerRunning, run, succeeds } from './lib/commands.mjs'
import { COPY_ROOT, ensureEnvFile, loadCopyConfig, processEnv } from './lib/copy-config.mjs'
import { assertContainerDatabase } from './lib/database-server.mjs'
import { pendingWork, prepareDependencies } from './lib/dependencies.mjs'
import { stopProcess } from './lib/processes.mjs'
import { assertPortFree, describeServices, isUpToDate, startService, waitUntilReady } from './lib/services.mjs'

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

/** Só os nomes: DATABASE_URL tem a senha do banco. */
function warnIgnoredKeys({ ignoredKeys }) {
  if (ignoredKeys.length === 0) return
  console.log(`Aviso: foram ignorados os valores de ${ignoredKeys.join(', ')} em api/.env. Cada cópia usa os seus.`)
}

async function prepareDatabase(config) {
  // O Docker Desktop no WSL não acusa a porta ocupada, e as migrations iriam para o banco de outro programa.
  if (!isContainerRunning(config, 'db')) await assertPortFree({ name: 'db', port: config.db.port })
  compose(config, ['up', '-d', '--wait', 'db'])
  assertContainerDatabase(config)
  const bin = path.join(config.api.dir, 'node_modules/.bin')
  const options = { cwd: config.api.dir, env: processEnv(config.api.settings) }
  run(path.join(bin, 'prisma'), ['migrate', 'deploy'], options)
  run(path.join(bin, 'tsx'), ['prisma/seed.ts'], options)
}

/** Reinstalar apaga node_modules, então quem roda a partir dele para antes e volta com os demais. */
async function prepareAllDependencies(config, services) {
  for (const part of [config.api, config.web]) {
    const { install, generate } = pendingWork(part.dir)
    if (!install && !generate) continue
    for (const service of services) {
      if (service.part === part) await stopProcess(config, service.name)
    }
    prepareDependencies(part.dir, { env: processEnv(part.settings) })
  }
}

async function startServices(config, services) {
  const outdated = []
  for (const service of services) {
    if (!(await isUpToDate(config, service))) outdated.push(service)
  }
  for (const service of outdated) await stopProcess(config, service.name)
  for (const service of outdated) await assertPortFree(service)
  for (const service of outdated) startService(config, service)
  for (const service of outdated) await waitUntilReady(config, service)
}

function printCopy({ api, web, database, uploadDir }) {
  console.log(`
Cópia no ar:
  API:    ${api.url}
  Front:  ${web.url}
  Banco:  ${database}
  Anexos: ${uploadDir}

Para encerrar: npm run down`)
}

async function up() {
  step('Conferindo a máquina')
  checkMachine()

  step('Preparando a configuração')
  ensureEnvFile(COPY_ROOT)
  const config = loadCopyConfig()
  warnIgnoredKeys(config)
  const services = describeServices(config)

  step('Conferindo as dependências')
  await prepareAllDependencies(config, services)

  step('Preparando o banco')
  await prepareDatabase(config)

  step('Subindo API, worker e front')
  await startServices(config, services)
  printCopy(config)
}

try {
  await up()
} catch (err) {
  console.error(`\nA subida parou: ${err.message}`)
  process.exitCode = 1
}
