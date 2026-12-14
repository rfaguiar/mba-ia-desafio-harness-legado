import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Services } from './services'
import { startTestServer } from './test-server'

// O app lê a configuração ao ser carregado. Os imports ficam no topo, e não dentro de um teste, porque carregar as
// dependências numa instalação nova pode passar do tempo de um teste.
vi.hoisted(() => {
  vi.stubEnv('DATABASE_URL', 'postgresql://localhost:5432/balcao')
})

// A origem é respondida pelo CORS antes de qualquer rota: nada aqui consulta o banco.
async function allowedOrigin() {
  const { createApp } = await import('./app')
  const server = await startTestServer(createApp({} as Services))
  try {
    const response = await fetch(`${server.url}/api/rota-inexistente`)
    return response.headers.get('access-control-allow-origin')
  } finally {
    await server.close()
  }
}

describe('origem aceita pela API', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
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
