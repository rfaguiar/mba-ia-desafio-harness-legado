import assert from 'node:assert/strict'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { assertPortFree, describeServices, isUpToDate, startService, waitUntilReady } from './services.mjs'
import { cleanUp, createTestCopy } from './test-processes.mjs'

let copy

beforeEach(() => {
  copy = createTestCopy('balcao-services-')
  fs.mkdirSync(path.join(copy.root, 'api/node_modules'), { recursive: true })
})

afterEach(cleanUp)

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

test('inicia o front na porta da cópia', () => {
  const part = { dir: copy.root, settings: {} }
  const config = { api: { ...part, url: 'http://localhost:4001', port: '4001' }, web: { ...part, url: 'http://localhost:5174', port: '5174' } }
  const front = describeServices(config).find(({ name }) => name === 'web')
  assert.deepEqual(front.args, ['--port', '5174'])
})
