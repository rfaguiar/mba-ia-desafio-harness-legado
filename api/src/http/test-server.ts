import type { AddressInfo } from 'node:net'
import type { Express } from 'express'
import { TEST_SERVER_HOST } from '../config/test-hosts'
import type { Role } from '../domain/ticket'
import { createApp } from './app'
import { signToken } from './middlewares/auth'
import type { Services } from './services'

type FakeServices = { [Name in keyof Services]?: Partial<Services[Name]> }

/** Sobe o app numa porta livre, para os testes chamarem as rotas pelo HTTP. */
export async function startTestServer(app: Express) {
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  const { port } = server.address() as AddressInfo
  return {
    url: `http://${TEST_SERVER_HOST}:${port}`,
    async close() {
      const closed = new Promise((resolve) => server.close(resolve))
      server.closeAllConnections()
      await closed
    },
  }
}

/** Faz uma chamada à API montada com serviços falsos, que precisam ter só o que a rota chamada usa. */
export async function callWithFakes(fakes: FakeServices, path: string, init: RequestInit & { role?: Role } = {}) {
  const { role = 'agent', headers, ...options } = init
  const server = await startTestServer(createApp(fakes as Services))
  try {
    const authorization = `Bearer ${signToken({ id: 'u1', role })}`
    const response = await fetch(`${server.url}${path}`, { ...options, headers: { authorization, ...headers } })
    const text = await response.text()
    return { status: response.status, headers: response.headers, text }
  } finally {
    await server.close()
  }
}
