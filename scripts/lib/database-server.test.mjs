import assert from 'node:assert/strict'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { assertSameServer, startDatabase } from './database-server.mjs'
import { PortTakenError } from './ports.mjs'

const CONFIG = {
  db: { port: '5432' },
  database: 'localhost:6000/balcao',
  api: { settings: { DATABASE_URL: 'postgresql://usuario:segredo@localhost:6000/balcao' } },
}
const CONTAINER_ID = '7655555555555555555'

function refusal(urlId) {
  try {
    assertSameServer(CONFIG, { containerId: CONTAINER_ID, urlId })
  } catch (err) {
    return err.message
  }
  return assert.fail('o servidor deveria ter sido recusado')
}

test('aceita o servidor que é o do container', () => {
  assertSameServer(CONFIG, { containerId: CONTAINER_ID, urlId: CONTAINER_ID })
})

test('recusa outro servidor, e diz qual banco, que nada mudou e o que fazer', () => {
  const message = refusal('7644444444444444444')
  assert.match(message, /localhost:6000\/balcao não é o Postgres do container desta cópia/)
  assert.match(message, /Nenhum banco foi alterado/)
  assert.match(message, /porta 5432/)
  assert.doesNotMatch(message, /DATABASE_URL/)
})

test('recusa o servidor que não pôde ser consultado', () => {
  assert.match(refusal(null), /não foi possível consultar o banco localhost:6000\/balcao[^]*Nenhum banco foi alterado/)
})

test('não mostra usuário nem senha', () => {
  for (const urlId of ['7644444444444444444', null]) assert.doesNotMatch(refusal(urlId), /usuario|segredo/)
})

test('trata outro servidor como porta tomada', () => {
  for (const urlId of ['7644444444444444444', null]) {
    assert.throws(
      () => assertSameServer(CONFIG, { containerId: CONTAINER_ID, urlId }),
      (err) => err instanceof PortTakenError && err.port === 5432,
    )
  }
})

/** Sobe o banco com um Docker de teste, em que o `up` falha e nenhum container fica no ar. */
async function startWithFailingDocker(port) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-database-')))
  const terminalPath = process.env.PATH
  fs.writeFileSync(path.join(root, 'docker'), '#!/bin/sh\ncase "$*" in *" up "*) exit 1 ;; esac\n', { mode: 0o755 })
  process.env.PATH = `${root}${path.delimiter}${terminalPath}`
  try {
    await startDatabase({ root, composeProject: 'balcao-teste', db: { port: String(port) } })
  } finally {
    process.env.PATH = terminalPath
    fs.rmSync(root, { recursive: true })
  }
}

function listen() {
  return new Promise((resolve) => {
    const server = net.createServer().listen(0, () => resolve(server))
  })
}

test('trata como porta tomada o Compose que falha com a porta ocupada', async () => {
  const server = await listen()
  const { port } = server.address()
  try {
    await assert.rejects(startWithFailingDocker(port), (err) => err instanceof PortTakenError && err.port === port)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('mantém o erro do Compose quando a falha não é a porta', async () => {
  const server = await listen()
  const { port } = server.address()
  await new Promise((resolve) => server.close(resolve))
  await assert.rejects(
    startWithFailingDocker(port),
    (err) => !(err instanceof PortTakenError) && /Falhou: docker compose/.test(err.message),
  )
})
