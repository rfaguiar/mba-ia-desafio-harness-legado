import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { findProcesses, startProcess } from './lib/processes.mjs'
import { cleanUp, createTestCopy } from './lib/test-processes.mjs'

const ATTACHMENT = '3f2b8c1e-5d4a-4b6c-9e7f-0a1b2c3d4e5f.txt'

let copy
let bin
let uploadDir
let dockerLog

beforeEach(() => {
  copy = createTestCopy('balcao-down-')
  const { root } = copy
  bin = path.join(root, 'bin')
  uploadDir = path.join(root, '.balcao/uploads')
  dockerLog = path.join(root, 'docker.log')

  fs.cpSync(fileURLToPath(new URL('.', import.meta.url)), path.join(root, 'scripts'), { recursive: true })
  fs.mkdirSync(path.join(root, 'api/node_modules'), { recursive: true })
  fs.writeFileSync(path.join(root, 'api/node_modules/idle.cjs'), 'setInterval(() => {}, 1000)')
  fs.writeFileSync(
    path.join(root, 'api/.env.example'),
    'DATABASE_URL=postgresql://localhost:5432/balcao\nPORT=4000\nUPLOAD_DIR=/tmp/balcao/uploads\n',
  )
  fs.mkdirSync(uploadDir, { recursive: true })
  fs.writeFileSync(path.join(uploadDir, ATTACHMENT), 'anexo')
  fs.mkdirSync(bin)
  writeExecutable('docker', `echo "$@" >> '${dockerLog}'`)

  for (const name of ['api', 'worker', 'web']) start(name)
})

afterEach(cleanUp)

function start(name) {
  startProcess(copy, {
    name,
    command: process.execPath,
    args: [path.join(copy.root, 'api/node_modules/idle.cjs')],
    cwd: copy.root,
    env: process.env,
    fingerprint: 'x',
  })
}

function writeExecutable(name, script) {
  fs.writeFileSync(path.join(bin, name), `#!/bin/sh\n${script}\n`, { mode: 0o755 })
}

/** O primeiro processo a encerrar é o front: falhar só na primeira listagem deixa só ele no ar. */
function failFirstProcessListing() {
  const failed = path.join(copy.root, 'ps-falhou')
  const realPs = spawnSync('which', ['ps'], { encoding: 'utf8' }).stdout.trim()
  writeExecutable('ps', `[ -e '${failed}' ] || { touch '${failed}'; exit 1; }\nexec ${realPs} "$@"`)
}

function down(args = [], terminal = {}) {
  return spawnSync(process.execPath, [path.join(copy.root, 'scripts/down.mjs'), ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...terminal, PATH: `${bin}${path.delimiter}${process.env.PATH}` },
  })
}

function running() {
  return ['api', 'worker', 'web'].filter((name) => findProcesses(copy, name).length > 0)
}

test('encerra o resto quando um processo falha, e relata a falha no fim', () => {
  failFirstProcessListing()
  const { status, stderr } = down()
  assert.equal(status, 1)
  assert.match(stderr, /web: .*listar os processos/)
  assert.deepEqual(running(), ['web'])
  assert.match(fs.readFileSync(dockerLog, 'utf8'), / down\n$/)
})

test('não apaga nada com --wipe enquanto um processo continua no ar', () => {
  failFirstProcessListing()
  const { status, stderr } = down(['--wipe'])
  assert.equal(status, 1)
  assert.match(stderr, /anexos foram preservados/)
  assert.deepEqual(running(), ['web'])
  assert.ok(fs.existsSync(path.join(uploadDir, ATTACHMENT)))
  assert.match(fs.readFileSync(dockerLog, 'utf8'), / down\n$/)
})

test('apaga tudo da cópia com --wipe quando tudo encerra', () => {
  const { status } = down(['--wipe'])
  assert.equal(status, 0)
  assert.deepEqual(running(), [])
  assert.equal(fs.existsSync(uploadDir), false)
  assert.equal(fs.existsSync(copy.stateDir), false)
  assert.match(fs.readFileSync(dockerLog, 'utf8'), / down --volumes\n$/)
})

test('encerra sem ports.json e com .env inválido, com e sem --wipe', () => {
  assert.equal(fs.existsSync(path.join(copy.stateDir, 'ports.json')), false)
  fs.writeFileSync(path.join(copy.root, 'api/.env'), 'DATABASE_URL=invalida\n')
  const { status, stderr } = down()
  assert.equal(status, 0, stderr)
  assert.deepEqual(running(), [])
  assert.match(fs.readFileSync(dockerLog, 'utf8'), / down\n$/)
  assert.ok(fs.existsSync(path.join(uploadDir, ATTACHMENT)))

  start('api')
  assert.equal(down(['--wipe']).status, 0)
  assert.deepEqual(running(), [])
  assert.match(fs.readFileSync(dockerLog, 'utf8'), / down --volumes\n$/)
  assert.equal(fs.existsSync(uploadDir), false)
})

test('usa o projeto e a porta da cópia, mesmo com outros no terminal', () => {
  writeExecutable('docker', `echo "$BALCAO_DB_PORT $@" >> '${dockerLog}'`)
  const { status, stderr } = down([], { COMPOSE_PROJECT_NAME: 'outro', BALCAO_DB_PORT: '6999' })
  assert.equal(status, 0, stderr)
  assert.match(fs.readFileSync(dockerLog, 'utf8'), /^5432 compose -p balcao-[0-9a-f]{12} -f docker-compose.yml down\n$/)
})
