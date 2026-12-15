import path from 'node:path'
import { publishedPort, run, succeeds } from './lib/commands.mjs'
import { COPY_ROOT, ensureEnvFile, ensureUploadDir, loadCopyConfig, processEnv } from './lib/copy-config.mjs'
import { assertContainerDatabase, startDatabase } from './lib/database-server.mjs'
import { pendingWork, prepareDependencies } from './lib/dependencies.mjs'
import { activateHook } from './lib/git-hooks.mjs'
import { choosePorts, createPortRetry, readPorts } from './lib/ports.mjs'
import { findProcesses, stopProcess } from './lib/processes.mjs'
import { assertPortFree, describeServices, isUpToDate, startService, waitUntilReady } from './lib/services.mjs'

const MIN_NODE = [22, 13]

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

/** Escolhe e guarda as portas de `names`, e relê a configuração, a única que as traz. */
async function choosePortsAndReload(config, names, options) {
  await choosePorts(config, names, options)
  return loadCopyConfig(config.root)
}

/** Devolve a configuração com a porta do banco. As de API e front ainda podem mudar. */
async function prepareDatabase(beforePorts, avoid) {
  // Com o banco no ar, vale a porta que o Docker informa, para o container não ser recriado.
  const inUse = { db: publishedPort(beforePorts, 'db', 5432) }
  const withDbPort = await choosePortsAndReload(beforePorts, ['db'], { inUse, avoid })
  await startDatabase(withDbPort)
  assertContainerDatabase(withDbPort)
  const bin = path.join(withDbPort.api.dir, 'node_modules/.bin')
  const options = { cwd: withDbPort.api.dir, env: processEnv(withDbPort.api.settings) }
  run(path.join(bin, 'prisma'), ['migrate', 'deploy'], options)
  run(path.join(bin, 'tsx'), ['prisma/seed.ts'], options)
  return withDbPort
}

/** Só os nomes: DATABASE_URL tem a senha do banco. */
function warnIgnoredKeys({ ignoredKeys }) {
  if (ignoredKeys.length === 0) return
  console.log(`Aviso: foram ignorados os valores de ${ignoredKeys.join(', ')} em api/.env. Cada cópia usa os seus.`)
}

/** Reinstalar apaga node_modules, então quem roda a partir dele para antes e volta com os demais. */
async function prepareAllDependencies(config, services) {
  for (const part of [config.api, config.web, config.gates, config.blackbox]) {
    const { install, generate } = pendingWork(part.dir)
    if (!install && !generate) continue
    for (const service of services) {
      if (service.part === part) await stopProcess(config, service.name)
    }
    prepareDependencies(part.dir, { env: processEnv(part.settings) })
  }
}

/** Devolve a configuração da cópia, com as três portas. */
async function startServices(withDbPort, avoid) {
  const saved = readPorts(withDbPort.stateDir)
  const running = ['api', 'web'].filter((name) => findProcesses(withDbPort, name).length > 0)
  // As duas juntas, porque cada processo precisa do endereço do outro.
  const inUse = Object.fromEntries(running.map((name) => [name, saved[name]]))
  const copy = await choosePortsAndReload(withDbPort, ['api', 'web'], { inUse, avoid })
  const services = describeServices(copy)
  const outdated = []
  for (const service of services) {
    if (!(await isUpToDate(copy, service))) outdated.push(service)
  }
  for (const service of outdated) await stopProcess(copy, service.name)
  for (const service of outdated) await assertPortFree(service)
  for (const service of outdated) startService(copy, service)
  for (const service of outdated) await waitUntilReady(copy, service)
  return copy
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
  // As portas aqui são as da subida anterior, ou as iniciais: só serve para o que não depende delas.
  const beforePorts = loadCopyConfig()

  // Antes das dependências: se a subida parar depois daqui, o hook já bloqueia o commit e pede `npm run up`.
  step('Ativando o hook de commit')
  const hookWarning = activateHook(COPY_ROOT)
  if (hookWarning) console.log(hookWarning)

  step('Conferindo as dependências')
  await prepareAllDependencies(beforePorts, describeServices(beforePorts))

  const retryOnTakenPort = createPortRetry()

  step('Preparando o banco')
  const withDbPort = await retryOnTakenPort((avoid) => prepareDatabase(beforePorts, avoid))

  step('Subindo API, worker e front')
  // A pasta não depende das portas: existe antes de a API e o worker gravarem nela.
  ensureUploadDir(withDbPort)
  const copy = await retryOnTakenPort((avoid) => startServices(withDbPort, avoid))
  // Só depois das portas escolhidas se sabe o que vale na cópia.
  warnIgnoredKeys(copy)
  printCopy(copy)
}

try {
  await up()
} catch (err) {
  console.error(`\nA subida parou: ${err.message}`)
  process.exitCode = 1
}
