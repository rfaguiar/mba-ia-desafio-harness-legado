import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
// Cada teste recarrega só ./env: carregar a biblioteca numa instalação nova pode passar do tempo de um teste.
import 'zod'

async function loadEnv() {
  const { env } = await import('./env')
  return env
}

describe('configuração da API', () => {
  beforeEach(() => {
    vi.stubEnv('DATABASE_URL', 'postgresql://localhost:5432/balcao')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it.each([
    ['PORT', '4000'],
    ['JWT_SECRET', 'dev-secret'],
    ['UPLOAD_DIR', '/tmp/balcao/uploads'],
    ['TRIAGE_INTERVAL_MS', 2000],
  ])('%s ausente ou vazia cai no padrão', async (name, expected) => {
    vi.stubEnv(name, undefined)
    expect(await loadEnv()).toHaveProperty(name, expected)

    vi.resetModules()
    vi.stubEnv(name, '')
    expect(await loadEnv()).toHaveProperty(name, expected)
  })

  it('usa os valores informados', async () => {
    vi.stubEnv('PORT', '4010')
    vi.stubEnv('JWT_SECRET', 'outro-segredo')
    vi.stubEnv('UPLOAD_DIR', '/var/anexos')
    vi.stubEnv('TRIAGE_INTERVAL_MS', '500')
    vi.stubEnv('OPENAI_API_KEY', 'chave')
    expect(await loadEnv()).toMatchObject({
      PORT: '4010',
      JWT_SECRET: 'outro-segredo',
      UPLOAD_DIR: '/var/anexos',
      TRIAGE_INTERVAL_MS: 500,
      OPENAI_API_KEY: 'chave',
    })
  })

  it('WEB_ORIGIN só cai no padrão quando ausente', async () => {
    vi.stubEnv('WEB_ORIGIN', undefined)
    expect(await loadEnv()).toHaveProperty('WEB_ORIGIN', 'http://localhost:5173')

    vi.resetModules()
    vi.stubEnv('WEB_ORIGIN', '')
    expect(await loadEnv()).toHaveProperty('WEB_ORIGIN', '')
  })

  it.each(['openai', 'fake', 'OpenAI', 'qualquer', ''])('AI_MODE aceita o texto "%s"', async (mode) => {
    vi.stubEnv('AI_MODE', mode)
    expect(await loadEnv()).toHaveProperty('AI_MODE', mode)
  })

  it('sobe sem AI_MODE e sem OPENAI_API_KEY', async () => {
    vi.stubEnv('AI_MODE', undefined)
    vi.stubEnv('OPENAI_API_KEY', undefined)
    const env = await loadEnv()
    expect(env.AI_MODE).toBeUndefined()
    expect(env.OPENAI_API_KEY).toBeUndefined()
  })

  it.each([undefined, ''])('recusa DATABASE_URL igual a %j', async (url) => {
    vi.stubEnv('DATABASE_URL', url)
    await expect(loadEnv()).rejects.toThrow('DATABASE_URL')
  })
})
