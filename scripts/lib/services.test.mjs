import assert from 'node:assert/strict'
import net from 'node:net'
import { test } from 'node:test'
import { assertPortFree } from './services.mjs'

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
