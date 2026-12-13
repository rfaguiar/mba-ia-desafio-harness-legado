import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'

// A origem é respondida pelo CORS antes de qualquer rota: nada aqui consulta o banco.
async function allowedOrigin() {
  const { app } = await import('./app')
  const server = app.listen(0)
  try {
    await new Promise((resolve) => server.once('listening', resolve))
    const { port } = server.address() as AddressInfo
    const response = await fetch(`http://127.0.0.1:${port}/api/rota-inexistente`, { headers: { connection: 'close' } })
    return response.headers.get('access-control-allow-origin')
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

describe('origem aceita pela API', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('aceita o front informado em WEB_ORIGIN', async () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://localhost:5432/balcao')
    vi.stubEnv('WEB_ORIGIN', 'http://localhost:5199')
    expect(await allowedOrigin()).toBe('http://localhost:5199')
  })

  it('aceita o front de sempre quando WEB_ORIGIN não é informada', async () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://localhost:5432/balcao')
    vi.stubEnv('WEB_ORIGIN', undefined)
    expect(await allowedOrigin()).toBe('http://localhost:5173')
  })
})
