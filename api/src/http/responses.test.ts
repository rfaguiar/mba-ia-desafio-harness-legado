import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
// Antes do app, que lê a configuração ao ser carregado.
import './test-unreachable-database'
import { services } from '../composition/container'
import { createApp } from './app'
import { signToken } from './middlewares/auth'
import { startTestServer } from './test-server'

// O comportamento fixado aqui é o que a API já tinha, mesmo onde parece bug. Nenhum caso chega a precisar do banco: o
// endereço dele não responde, e quem o consulta recebe 500 ou 503.
//
// O app lê a configuração ao ser carregado. Os imports ficam no topo, e não dentro de um teste, porque carregar as
// dependências numa instalação nova pode passar do tempo de um teste.
vi.hoisted(() => {
  vi.stubEnv('JWT_SECRET', 'segredo-do-teste')
})

type Call = { method?: string; token?: string; json?: unknown; body?: BodyInit; headers?: Record<string, string> }

let server: Awaited<ReturnType<typeof startTestServer>>
let tokens: Record<'customer' | 'agent' | 'admin', string>

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  tokens = {
    customer: signToken({ id: 'c1', role: 'customer' }),
    agent: signToken({ id: 'a1', role: 'agent' }),
    admin: signToken({ id: 'adm', role: 'admin' }),
  }
  server = await startTestServer(createApp(services))
})

afterAll(async () => {
  await server.close()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

async function call(path: string, { method = 'GET', token, json, body, headers = {} }: Call = {}) {
  const response = await fetch(`${server.url}${path}`, {
    method,
    headers: {
      ...(token && { authorization: `Bearer ${token}` }),
      ...(json !== undefined && { 'content-type': 'application/json' }),
      ...headers,
    },
    body: json === undefined ? body : JSON.stringify(json),
  })
  return { status: response.status, body: await response.json() }
}

function post(path: string, options: Call = {}) {
  return call(path, { ...options, method: 'POST' })
}

function failure(status: number, error: string, message: string) {
  return { status, body: { error, message } }
}

describe('respostas que não dependem do banco', () => {
  it('rota inexistente', async () => {
    const notFound = failure(404, 'not_found', 'Rota não encontrada')
    expect(await call('/api/nada')).toEqual(notFound)
    expect(await call('/api/auth/login', { method: 'DELETE' })).toEqual(notFound)
    expect(await call('/api/tickets/x/nada', { token: tokens.agent })).toEqual(notFound)
  })

  it('JSON inválido', async () => {
    const headers = { 'content-type': 'application/json' }
    expect(await post('/api/auth/login', { headers, body: '{ruim' })).toEqual(
      failure(400, 'bad_request', 'JSON inválido'),
    )
  })

  it('banco fora do ar', async () => {
    expect(await call('/api/health')).toEqual(failure(503, 'db_unavailable', 'Banco de dados não responde'))
    expect(await call('/api/stats', { token: tokens.admin })).toEqual(failure(500, 'internal_error', 'Erro interno'))
    expect(await call('/api/tickets', { token: tokens.agent })).toEqual(failure(500, 'internal_error', 'Erro interno'))
  })

  it.each([
    ['GET', '/api/auth/me'],
    ['GET', '/api/tickets'],
    ['POST', '/api/tickets'],
    ['GET', '/api/tickets/x/nada'],
    ['POST', '/api/tickets/x/attachments'],
    ['GET', '/api/attachments/x/download'],
    ['GET', '/api/stats'],
  ])('token ausente e inválido: %s %s', async (method, path) => {
    const missing = failure(401, 'unauthorized', 'Token ausente')
    expect(await call(path, { method })).toEqual(missing)
    expect(await call(path, { method, headers: { authorization: 'Basic abc' } })).toEqual(missing)
    expect(await call(path, { method, token: 'x' })).toEqual(failure(401, 'unauthorized', 'Token inválido'))
  })

  it('valida o cadastro e o login', async () => {
    const valid = { name: 'Maria', email: 'maria@x.com', password: '12345678' }
    const required = 'Invalid input: expected string, received undefined'
    for (const [json, message] of [
      [{ ...valid, name: '  ' }, 'Nome é obrigatório'],
      [{ ...valid, email: 'x' }, 'E-mail inválido'],
      [{ ...valid, password: '1234567' }, 'A senha precisa ter pelo menos 8 caracteres'],
      [{ name: '', email: 'x', password: '1' }, 'Nome é obrigatório'],
      [{}, required],
    ] as const) {
      expect(await post('/api/auth/register', { json })).toEqual(failure(422, 'validation_error', message))
    }
    expect(await post('/api/auth/login', { json: { email: 'maria@x.com' } })).toEqual(
      failure(422, 'validation_error', required),
    )
    expect(await post('/api/auth/login', { json: { password: '12345678' } })).toEqual(
      failure(422, 'validation_error', required),
    )
  })

  it('valida a abertura de chamado', async () => {
    const valid = { title: 'Problema no app', description: 'O aplicativo fecha sozinho ao abrir' }
    const title = 'Título deve ter entre 3 e 120 caracteres'
    const description = 'Descrição deve ter entre 10 e 5000 caracteres'
    for (const token of [tokens.agent, tokens.admin]) {
      expect(await post('/api/tickets', { token, json: {} })).toEqual(
        failure(403, 'forbidden', 'Só clientes podem abrir chamados'),
      )
    }
    for (const [json, message] of [
      [undefined, 'Invalid input: expected string, received undefined'],
      [{ ...valid, title: ' ab ' }, title],
      [{ ...valid, title: 'x'.repeat(121) }, title],
      [{ ...valid, description: 'curta' }, description],
      [{ ...valid, description: 'x'.repeat(5001) }, description],
    ] as const) {
      expect(await post('/api/tickets', { token: tokens.customer, json })).toEqual(
        failure(422, 'validation_error', message),
      )
    }
  })

  it('recusa filtro desconhecido ou repetido', async () => {
    for (const query of ['status=zzz', 'status=open&status=open', 'status[a]=open']) {
      expect(await call(`/api/tickets?${query}`, { token: tokens.customer })).toEqual(
        failure(422, 'validation_error', 'Status inválido'),
      )
    }
  })

  // Com o banco fora, procurar o chamado daria 500: o 403 mostra que a permissão vem antes.
  it.each([
    ['assign', 'Só atendentes e admins assumem chamados'],
    ['resolve', 'Só atendentes e admins resolvem chamados'],
    ['suggest-reply', 'Só atendentes e admins podem pedir sugestão'],
  ])('recusa ação de cliente: %s', async (action, message) => {
    expect(await post(`/api/tickets/x/${action}`, { token: tokens.customer })).toEqual(
      failure(403, 'forbidden', message),
    )
    expect(await post(`/api/tickets/x/${action}`, { token: tokens.agent })).toEqual(
      failure(500, 'internal_error', 'Erro interno'),
    )
  })

  it('recusa campo de upload com outro nome', async () => {
    const form = new FormData()
    form.append('outro', new Blob(['conteúdo'], { type: 'text/plain' }), 'a.txt')
    expect(await post('/api/tickets/x/attachments', { token: tokens.customer, body: form })).toEqual(
      failure(422, 'validation_error', 'Unexpected file field'),
    )
  })

  it('recusa estatísticas para quem não é admin', async () => {
    for (const token of [tokens.customer, tokens.agent]) {
      expect(await call('/api/stats', { token })).toEqual(failure(403, 'forbidden', 'Sem permissão'))
    }
  })
})
