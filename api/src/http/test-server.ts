import type { AddressInfo } from 'node:net'
import type { Express } from 'express'

/** Sobe o app numa porta livre, para os testes chamarem as rotas pelo HTTP. */
export async function startTestServer(app: Express) {
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}`,
    async close() {
      const closed = new Promise((resolve) => server.close(resolve))
      server.closeAllConnections()
      await closed
    },
  }
}
