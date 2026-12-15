import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
// Antes do app, que lê a configuração ao ser carregado.
import './test-database'
import { TEST_DATABASE_URL, TEST_WEB_ORIGIN } from '../config/test-hosts'
import type { Services } from './services'
import { startTestServer } from './test-server'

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
    vi.stubEnv('DATABASE_URL', TEST_DATABASE_URL)
    vi.stubEnv('WEB_ORIGIN', TEST_WEB_ORIGIN)
    expect(await allowedOrigin()).toBe(TEST_WEB_ORIGIN)
  })

  it('aceita o front de sempre quando WEB_ORIGIN não é informada', async () => {
    vi.stubEnv('DATABASE_URL', TEST_DATABASE_URL)
    vi.stubEnv('WEB_ORIGIN', undefined)
    const { DEFAULT_WEB_ORIGIN } = await import('../config/env')
    expect(await allowedOrigin()).toBe(DEFAULT_WEB_ORIGIN)
  })
})
