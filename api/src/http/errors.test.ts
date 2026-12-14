import express from 'express'
import { MulterError } from 'multer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BusinessError } from '../domain/errors'
import { asyncHandler, errorHandler } from './errors'
import { startTestServer } from './test-server'

async function responseTo(error: unknown) {
  const app = express()
  app.get(
    '/',
    asyncHandler(async () => {
      throw error
    }),
  )
  app.use(errorHandler)
  const server = await startTestServer(app)
  try {
    const response = await fetch(server.url)
    return { status: response.status, body: await response.json() }
  } finally {
    await server.close()
  }
}

describe('tradução de erros em resposta', () => {
  afterEach(() => {
    vi.restoreAllMocks()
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
