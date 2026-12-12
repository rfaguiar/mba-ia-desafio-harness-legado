import assert from 'node:assert/strict'
import net from 'node:net'
import { test } from 'node:test'
import { isPortFree } from './readiness.mjs'

function listen(host) {
  return new Promise((resolve) => {
    const server = net.createServer().listen(0, host, () => resolve(server))
  })
}

for (const host of ['127.0.0.1', '0.0.0.0']) {
  test(`percebe a porta ocupada em ${host} e a porta liberada depois`, async () => {
    const server = await listen(host)
    const { port } = server.address()
    const whileListening = await isPortFree(port)
    await new Promise((resolve) => server.close(resolve))
    assert.equal(whileListening, false)
    assert.equal(await isPortFree(port), true)
  })
}
