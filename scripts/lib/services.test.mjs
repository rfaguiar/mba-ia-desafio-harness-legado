import assert from 'node:assert/strict'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { stopProcess } from './processes.mjs'
import { assertPortFree, isUpToDate, startService, waitUntilReady } from './services.mjs'

let copy

beforeEach(() => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-services-')))
  fs.mkdirSync(path.join(root, 'api/node_modules'), { recursive: true })
  copy = { root, stateDir: path.join(root, '.balcao') }
})

afterEach(async () => {
  await stopProcess(copy, 'api')
  fs.rmSync(copy.root, { recursive: true })
})

function createService(source) {
  const script = path.join(copy.root, 'api/node_modules/servico.cjs')
  fs.writeFileSync(script, source)
  return {
    name: 'api',
    part: { dir: path.join(copy.root, 'api'), settings: {} },
    command: process.execPath,
    args: [script],
    script,
    processCount: 1,
    responds: async () => true,
  }
}

function listen() {
  return new Promise((resolve) => {
    const server = net.createServer().listen(0, () => resolve(server))
  })
}

test('recusa a porta ocupada, sem encerrar quem está nela, e aceita a porta livre', async () => {
  const server = await listen()
  const { port } = server.address()
  try {
    await assert.rejects(assertPortFree({ name: 'api', port }), new RegExp(`a porta ${port}, do serviço api, está ocupada`))
    assert.equal(server.listening, true)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
  await assertPortFree({ name: 'api', port })
})

test('para de esperar quando o processo encerra, e mostra o fim do log', async () => {
  const service = { ...createService("console.log('faltou algo'); process.exit(1)"), responds: async () => false }
  startService(copy, service)
  await assert.rejects(waitUntilReady(copy, service), /o processo api encerrou antes de ficar pronto[^]*faltou algo/)
})

test('mostra o motivo quando o executável não existe', async () => {
  const service = { ...createService(''), command: path.join(copy.root, 'ausente') }
  startService(copy, service)
  await assert.rejects(waitUntilReady(copy, service), /o processo api encerrou antes de ficar pronto[^]*ENOENT/)
})

test('espera o processo que demora a ficar pronto', async () => {
  const readyAt = Date.now() + 500
  const service = { ...createService('setInterval(() => {}, 1000)'), responds: async () => Date.now() >= readyAt }
  startService(copy, service)
  await waitUntilReady(copy, service)
  assert.ok(Date.now() >= readyAt)
})

test('mantém o serviço no ar só enquanto a configuração é a mesma', async () => {
  const service = createService('setInterval(() => {}, 1000)')
  assert.equal(await isUpToDate(copy, service), false)
  startService(copy, service)
  assert.equal(await isUpToDate(copy, service), true)
  const changed = { ...service, part: { ...service.part, settings: { PORT: '4500' } } }
  assert.equal(await isUpToDate(copy, changed), false)
})
