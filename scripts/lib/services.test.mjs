import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { PortTakenError } from './ports.mjs'
import { assertPortFree, describeServices, isUpToDate, startService, waitUntilReady } from './services.mjs'
import { logPath, stopProcess } from './processes.mjs'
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
    await assert.rejects(assertPortFree({ name: 'api', port }), PortTakenError)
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

const TAKEN_LOGS = [
  'Error: listen EADDRINUSE: address already in use :::4001',
  'Error: Port 4001 is already in use',
  // Como sai quando o terminal força as cores.
  'Error: Port \u001b[1m4001\u001b[22m is already in use',
]

// Sob o `tsx watch`, a API morre e o processo que observa continua vivo.
test('reconhece a porta tomada pelo log, sem esperar o tempo limite', async () => {
  for (const line of TAKEN_LOGS) {
    const source = `console.log(${JSON.stringify(line)}); setInterval(() => {}, 1000)`
    const service = { ...createService(source), port: '4001', responds: async () => false }
    startService(copy, service)
    const startedAt = Date.now()
    await assert.rejects(waitUntilReady(copy, service), (err) => {
      assert.ok(err instanceof PortTakenError)
      assert.equal(err.port, 4001)
      assert.match(err.message, /a porta 4001, do serviço api/)
      return true
    })
    assert.ok(Date.now() - startedAt < 10_000)
    await stopProcess(copy, 'api')
  }
})

test('não confunde outra falha com porta tomada', async () => {
  const source = "console.log('connect ECONNREFUSED; EADDRINUSE :::9999'); process.exit(1)"
  const service = { ...createService(source), port: '4001', responds: async () => false }
  startService(copy, service)
  await assert.rejects(waitUntilReady(copy, service), (err) => {
    assert.ok(!(err instanceof PortTakenError))
    assert.match(err.message, /encerrou antes de ficar pronto[^]*ECONNREFUSED/)
    return true
  })
})

test('não toma a resposta de outro programa na porta como a do próprio serviço', async () => {
  const other = http.createServer((_req, res) => res.end('ok', () => {}))
  await new Promise((resolve) => other.listen(0, resolve))
  const port = String(other.address().port)
  const part = { dir: copy.root, settings: {} }
  const url = `http://localhost:${port}`
  const config = { ...copy, api: { ...part, url, port }, web: { ...part, url, port } }
  const [api, , web] = describeServices(config)
  const results = []
  try {
    fs.mkdirSync(path.join(copy.stateDir, 'logs'), { recursive: true })
    results.push(await api.responds(), await web.responds())
    fs.writeFileSync(logPath(copy, 'api'), `API rodando em ${url}\n`)
    fs.writeFileSync(logPath(copy, 'web'), `  \u001b[32m➜\u001b[39m  \u001b[1mLocal\u001b[22m:   ${url}/\n`)
    results.push(await api.responds(), await web.responds())
  } finally {
    other.closeAllConnections()
    await new Promise((resolve) => other.close(resolve))
  }
  assert.deepEqual(results, [false, false, true, true])
})
