import { MulterError } from 'multer'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { BusinessError } from '../domain/errors'
import { callWithFakes } from './test-server'

// O app lê a configuração ao ser carregado. Os imports ficam no topo, e não dentro de um teste, porque carregar as
// dependências numa instalação nova pode passar do tempo de um teste.
vi.hoisted(() => {
  vi.stubEnv('DATABASE_URL', 'postgresql://localhost:5432/balcao')
})

/** A resposta de uma rota cujo serviço falhou com `error`. */
async function responseTo(error: Error) {
  const { status, text } = await callWithFakes({ tickets: { list: () => Promise.reject(error) } }, '/api/tickets')
  return { status, body: JSON.parse(text) }
}

describe('tradução de erros em resposta', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  afterAll(() => {
    vi.unstubAllEnvs()
  })

  it.each([
    ['unauthorized', 401],
    ['invalid_credentials', 401],
    ['forbidden', 403],
    ['not_found', 404],
    ['email_taken', 409],
    ['invalid_transition', 409],
    ['file_too_large', 413],
    ['unsupported_type', 415],
    ['validation_error', 422],
  ] as const)('%s responde %i', async (code, status) => {
    expect(await responseTo(new BusinessError(code, 'Uma mensagem'))).toEqual({
      status,
      body: { error: code, message: 'Uma mensagem' },
    })
  })

  it('erro do Multer responde 422 com a mensagem dele', async () => {
    expect(await responseTo(new MulterError('LIMIT_UNEXPECTED_FILE', 'outro'))).toEqual({
      status: 422,
      body: { error: 'validation_error', message: 'Unexpected file field' },
    })
  })

  it('erro desconhecido responde 500 e só o log traz a mensagem original', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const error = new Error('senha do banco errada')
    expect(await responseTo(error)).toEqual({
      status: 500,
      body: { error: 'internal_error', message: 'Erro interno' },
    })
    expect(log).toHaveBeenCalledWith('erro inesperado', error)
  })
})
