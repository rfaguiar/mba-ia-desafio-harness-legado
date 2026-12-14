import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { BusinessError } from '../domain/errors'
import type { Attachment, Reply, Ticket } from '../domain/ticket'
import { callWithFakes } from './test-server'

// O app lê a configuração ao ser carregado. Os imports ficam no topo, e não dentro de um teste, porque carregar as
// dependências numa instalação nova pode passar do tempo de um teste.
vi.hoisted(() => {
  vi.stubEnv('DATABASE_URL', 'postgresql://localhost:5432/balcao')
})

const createdAt = new Date('2024-01-02T03:04:05.678Z')
const updatedAt = new Date('2024-02-03T04:05:06.789Z')

const ticket: Ticket = {
  id: 't1',
  title: 'Erro no login',
  description: 'A tela fecha sozinha ao entrar',
  status: 'in_progress',
  category: 'technical',
  priority: null,
  triageStatus: 'done',
  customerId: 'c1',
  assigneeId: 'u1',
  createdAt,
  updatedAt,
}

const ticketJson = {
  id: 't1',
  title: 'Erro no login',
  description: 'A tela fecha sozinha ao entrar',
  status: 'in_progress',
  category: 'technical',
  priority: null,
  triageStatus: 'done',
  customerId: 'c1',
  assigneeId: 'u1',
  createdAt: '2024-01-02T03:04:05.678Z',
  updatedAt: '2024-02-03T04:05:06.789Z',
}

const reply: Reply = {
  id: 'r1',
  ticketId: 't1',
  authorId: 'u1',
  body: 'Já estamos olhando',
  createdAt,
  author: { id: 'u1', name: 'Ana', role: 'agent' },
}

const replyJson = {
  id: 'r1',
  ticketId: 't1',
  authorId: 'u1',
  body: 'Já estamos olhando',
  createdAt: '2024-01-02T03:04:05.678Z',
  author: { id: 'u1', name: 'Ana', role: 'agent' },
}

// O nome chega trocado do Multer, e é assim que ele é gravado e devolvido.
const attachment: Attachment = {
  id: 'x1',
  ticketId: 't1',
  uploaderId: 'u1',
  originalName: 'fatura aÃ§Ã£o.txt',
  storedName: 'guardado.txt',
  mimeType: 'text/plain',
  sizeBytes: 8,
  createdAt,
}

const attachmentJson = {
  id: 'x1',
  ticketId: 't1',
  uploaderId: 'u1',
  originalName: 'fatura aÃ§Ã£o.txt',
  storedName: 'guardado.txt',
  mimeType: 'text/plain',
  sizeBytes: 8,
  createdAt: '2024-01-02T03:04:05.678Z',
}

/** Um registro do banco com uma coluna a mais, que a resposta não pode deixar passar. */
function withExtraColumn<T extends object>(record: T): T {
  return Object.assign({ extra: 'só do banco' }, record)
}

const user = { id: 'u1', role: 'agent' }

describe('formato das respostas', () => {
  afterAll(() => {
    vi.unstubAllEnvs()
  })

  it('banco no ar', async () => {
    const { status, text } = await callWithFakes({ checkDatabase: async () => {} }, '/api/health')
    expect(status).toBe(200)
    expect(JSON.parse(text)).toEqual({ status: 'ok', db: 'ok' })
  })

  it('lista e detalhe do chamado', async () => {
    const list = vi.fn(async () => ({ items: [withExtraColumn(ticket)], page: 2, pageSize: 20, total: 21 }))
    const page = await callWithFakes({ tickets: { list } }, '/api/tickets?status=open&page=2')
    expect(page.status).toBe(200)
    expect(JSON.parse(page.text)).toEqual({ items: [ticketJson], page: 2, pageSize: 20, total: 21 })
    expect(list).toHaveBeenCalledWith(user, { status: 'open', page: '2' })

    const details = { ...withExtraColumn(ticket), replies: [withExtraColumn(reply)], attachments: [attachment] }
    const getDetails = vi.fn(async () => details)
    const detail = await callWithFakes({ tickets: { getDetails } }, '/api/tickets/t1')
    expect(detail.status).toBe(200)
    expect(JSON.parse(detail.text)).toEqual({ ...ticketJson, replies: [replyJson], attachments: [attachmentJson] })
    expect(getDetails).toHaveBeenCalledWith(user, 't1')
  })

  it('chamado aberto, assumido e resolvido', async () => {
    const action = vi.fn(async () => withExtraColumn(ticket))
    const created = await callWithFakes({ tickets: { create: action } }, '/api/tickets', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Erro no login' }),
    })
    expect(created.status).toBe(201)
    expect(JSON.parse(created.text)).toEqual(ticketJson)
    expect(action).toHaveBeenLastCalledWith(user, { title: 'Erro no login' })

    for (const name of ['assign', 'resolve'] as const) {
      const { status, text } = await callWithFakes({ tickets: { [name]: action } }, `/api/tickets/t1/${name}`, {
        method: 'POST',
      })
      expect(status).toBe(200)
      expect(JSON.parse(text)).toEqual(ticketJson)
      expect(action).toHaveBeenLastCalledWith(user, 't1')
    }
  })

  it('resposta criada', async () => {
    const addReply = vi.fn(async () => withExtraColumn(reply))
    const { status, text } = await callWithFakes({ tickets: { addReply } }, '/api/tickets/t1/replies', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ body: 'Já estamos olhando' }),
    })
    expect(status).toBe(201)
    expect(JSON.parse(text)).toEqual(replyJson)
    expect(addReply).toHaveBeenCalledWith(user, 't1', { body: 'Já estamos olhando' })
  })

  it('anexo enviado', async () => {
    const upload = vi.fn(async () => attachment)
    const form = new FormData()
    form.append('file', new Blob(['conteúdo'], { type: 'text/plain' }), 'fatura ação.txt')
    const { status, text } = await callWithFakes({ attachments: { upload } }, '/api/tickets/t1/attachments', {
      method: 'POST',
      body: form,
    })
    expect(status).toBe(201)
    expect(JSON.parse(text)).toEqual(attachmentJson)
    expect(upload).toHaveBeenCalledWith(
      user,
      't1',
      expect.objectContaining({
        originalname: 'fatura aÃ§Ã£o.txt',
        mimetype: 'text/plain',
        size: 9,
        buffer: Buffer.from('conteúdo'),
      }),
    )
  })

  it('download com nome acentuado', async () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-download-'))
    const filePath = path.join(folder, 'guardado.txt')
    fs.writeFileSync(filePath, 'conteúdo')
    try {
      const getForDownload = vi.fn(async () => ({ attachment, filePath }))
      const response = await callWithFakes({ attachments: { getForDownload } }, '/api/attachments/x1/download')
      expect(response.status).toBe(200)
      expect(response.text).toBe('conteúdo')
      expect(response.headers.get('content-type')).toBe('text/plain')
      expect(response.headers.get('content-disposition')).toBe(
        `attachment; filename="fatura a____o.txt"; filename*=UTF-8''fatura%20a%C3%83%C2%A7%C3%83%C2%A3o.txt`,
      )
      expect(getForDownload).toHaveBeenCalledWith(user, 'x1')
    } finally {
      fs.rmSync(folder, { recursive: true })
    }
  })

  it('cadastro e login', async () => {
    const account = { id: 'u9', name: 'Maria', email: 'maria@x.com', role: 'customer' as const }
    const request = {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: ' Maria ', email: ' Maria@X.com ', password: '12345678' }),
    }
    const register = vi.fn(async () => account)
    const registered = await callWithFakes({ auth: { register } }, '/api/auth/register', request)
    expect(registered.status).toBe(201)
    expect(JSON.parse(registered.text)).toEqual(account)
    expect(register).toHaveBeenCalledWith({ name: 'Maria', email: 'maria@x.com', password: '12345678' })

    const loggedIn = await callWithFakes({ auth: { login: async () => account } }, '/api/auth/login', request)
    expect(loggedIn.status).toBe(200)
    expect(JSON.parse(loggedIn.text)).toEqual({ token: expect.any(String), user: account })
  })

  it('usuário atual', async () => {
    const account = { id: 'u1', name: 'Ana', email: 'ana@x.com', role: 'agent' as const }
    const getCurrentUser = vi.fn(async () => account)
    const found = await callWithFakes({ auth: { getCurrentUser } }, '/api/auth/me')
    expect(found.status).toBe(200)
    expect(JSON.parse(found.text)).toEqual(account)
    expect(getCurrentUser).toHaveBeenCalledWith('u1')

    getCurrentUser.mockRejectedValue(new BusinessError('unauthorized', 'Usuário não encontrado'))
    const missing = await callWithFakes({ auth: { getCurrentUser } }, '/api/auth/me')
    expect(missing.status).toBe(401)
    expect(JSON.parse(missing.text)).toEqual({ error: 'unauthorized', message: 'Usuário não encontrado' })
  })

  it.each([
    ['sugestão com conteúdo', 'Olá, Carlos!'],
    ['sugestão sem conteúdo', null],
  ])('%s', async (_name, suggestion) => {
    const suggestReply = vi.fn(async () => suggestion)
    const { status, text } = await callWithFakes({ suggestions: { suggestReply } }, '/api/tickets/t1/suggest-reply', {
      method: 'POST',
    })
    expect(status).toBe(200)
    expect(JSON.parse(text)).toEqual({ suggestion })
    expect(suggestReply).toHaveBeenCalledWith(user, 't1')
  })

  it('estatísticas', async () => {
    const counts = {
      byStatus: { open: 1, in_progress: 0, resolved: 0 },
      byCategory: { billing: 0, technical: 0, account: 0, other: 0, untriaged: 1 },
      byPriority: { low: 0, medium: 0, high: 0, urgent: 0, untriaged: 1 },
    }
    const { status, text } = await callWithFakes({ stats: { getStats: async () => counts } }, '/api/stats', {
      role: 'admin',
    })
    expect(status).toBe(200)
    expect(JSON.parse(text)).toEqual(counts)
  })
})
