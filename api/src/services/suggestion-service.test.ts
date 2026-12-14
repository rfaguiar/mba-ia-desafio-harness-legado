import { describe, expect, it, vi } from 'vitest'
import type { CurrentUser, Ticket } from '../domain/ticket'
import { SuggestionService } from './suggestion-service'

const agent: CurrentUser = { id: 'a1', role: 'agent' }

const ticket: Ticket = {
  id: 't1',
  title: 'Erro no login',
  description: 'A tela fecha sozinha ao entrar',
  status: 'open',
  category: null,
  priority: null,
  triageStatus: 'pending',
  customerId: 'c1',
  assigneeId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
}

function setup({ customer = { name: 'Maria' } as { name: string } | null, suggestion = 'Olá!' as string | null } = {}) {
  const tickets = { getById: vi.fn(async () => ticket) }
  const users = { findById: vi.fn(async () => customer) }
  const ai = { suggestReply: vi.fn(async () => suggestion) }
  return { tickets, users, ai, service: new SuggestionService(tickets, users, ai) }
}

describe('SuggestionService', () => {
  it('pede a sugestão à IA com o nome do cliente e o texto do chamado', async () => {
    const { service, tickets, users, ai } = setup()
    expect(await service.suggestReply(agent, 't1')).toBe('Olá!')
    expect(tickets.getById).toHaveBeenCalledWith(agent, 't1')
    expect(users.findById).toHaveBeenCalledWith('c1')
    expect(ai.suggestReply).toHaveBeenCalledWith({
      customerName: 'Maria',
      title: 'Erro no login',
      description: 'A tela fecha sozinha ao entrar',
    })
  })

  it('recusa cliente sem procurar o chamado', async () => {
    const { service, tickets, ai } = setup()
    await expect(service.suggestReply({ id: 'c1', role: 'customer' }, 't1')).rejects.toMatchObject({
      code: 'forbidden',
      message: 'Só atendentes e admins podem pedir sugestão',
    })
    expect(tickets.getById).not.toHaveBeenCalled()
    expect(ai.suggestReply).not.toHaveBeenCalled()
  })

  it('usa "cliente" quando ele não está no banco', async () => {
    const { service, ai } = setup({ customer: null })
    await service.suggestReply(agent, 't1')
    expect(ai.suggestReply).toHaveBeenCalledWith(expect.objectContaining({ customerName: 'cliente' }))
  })

  it('repassa a falta de conteúdo da IA', async () => {
    const { service } = setup({ suggestion: null })
    expect(await service.suggestReply(agent, 't1')).toBeNull()
  })
})
