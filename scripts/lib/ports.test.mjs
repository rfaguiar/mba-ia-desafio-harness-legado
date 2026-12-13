import assert from 'node:assert/strict'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { choosePorts, readPorts } from './ports.mjs'
import { isPortFree } from './readiness.mjs'

let copy
let file
let servers

beforeEach(() => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-ports-')))
  copy = { root, stateDir: path.join(root, '.balcao') }
  file = path.join(copy.stateDir, 'ports.json')
  servers = []
})

afterEach(async () => {
  await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))))
  fs.rmSync(copy.root, { recursive: true, force: true })
})

async function occupy(port) {
  const server = net.createServer()
  await new Promise((resolve, reject) => server.once('error', reject).listen(port, resolve))
  servers.push(server)
  return server
}

/** Começo de uma faixa de portas livres, longe das que as cópias usam. */
async function freeRange(size) {
  for (let start = 20_000 + Math.floor(Math.random() * 20_000); ; start += size) {
    const ports = Array.from({ length: size }, (_, i) => start + i)
    if ((await Promise.all(ports.map(isPortFree))).every(Boolean)) return start
  }
}

function save(ports) {
  fs.mkdirSync(copy.stateDir, { recursive: true })
  fs.writeFileSync(file, typeof ports === 'string' ? ports : JSON.stringify(ports))
}

test('usa o ponto de partida quando está livre', async () => {
  const start = await freeRange(3)
  const { api } = await choosePorts(copy, ['api'], { starts: { api: start }, range: 3 })
  assert.equal(api, start)
  assert.deepEqual(readPorts(copy.stateDir), { api: start })
})

test('pula a porta ocupada sem encerrar quem está nela', async () => {
  const start = await freeRange(3)
  const server = await occupy(start)
  const { api } = await choosePorts(copy, ['api'], { starts: { api: start }, range: 3 })
  assert.equal(api, start + 1)
  assert.equal(server.listening, true)
})

test('mantém a porta guardada quando está livre', async () => {
  const start = await freeRange(3)
  save({ api: start + 2 })
  const { api } = await choosePorts(copy, ['api'], { starts: { api: start }, range: 3 })
  assert.equal(api, start + 2)
})

test('mantém a porta em uso pela própria cópia', async () => {
  const start = await freeRange(3)
  await occupy(start + 2)
  save({ api: start + 2 })
  const { api } = await choosePorts(copy, ['api'], { starts: { api: start }, range: 3, inUse: { api: start + 2 } })
  assert.equal(api, start + 2)
})

test('troca a porta guardada que outro programa ocupou', async () => {
  const start = await freeRange(3)
  await occupy(start + 2)
  save({ api: start + 2, db: 5433 })
  const ports = await choosePorts(copy, ['api'], { starts: { api: start }, range: 3 })
  assert.equal(ports.api, start)
  assert.deepEqual(readPorts(copy.stateDir), { api: start, db: 5433 })
})

test('não repete a porta de outro serviço da cópia', async () => {
  const start = await freeRange(4)
  const starts = { api: start, web: start, db: start }
  save({ db: start })
  const { api, web } = await choosePorts(copy, ['api', 'web'], { starts, range: 4 })
  assert.deepEqual([api, web], [start + 1, start + 2])
})

test('trata arquivo ilegível como primeira subida', async () => {
  const start = await freeRange(3)
  for (const content of ['{ quebrado', 'null', '{"api":"4000"}']) {
    save(content)
    const { api } = await choosePorts(copy, ['api'], { starts: { api: start }, range: 3 })
    assert.equal(api, start)
  }
})

test('informa a faixa quando nenhuma porta está livre', async () => {
  const start = await freeRange(2)
  await occupy(start)
  await occupy(start + 1)
  await assert.rejects(
    choosePorts(copy, ['web'], { starts: { web: start }, range: 2 }),
    new RegExp(`serviço web entre ${start} e ${start + 1}`),
  )
})
