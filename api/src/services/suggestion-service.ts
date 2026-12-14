import { BusinessError } from '../domain/errors'
import type { CurrentUser, Ticket } from '../domain/ticket'

type TicketAccess = {
  getById(user: CurrentUser, id: string): Promise<Ticket>
}

type CustomerLookup = {
  findById(id: string): Promise<{ name: string } | null>
}

type ReplySuggester = {
  suggestReply(input: { customerName: string; title: string; description: string }): Promise<string | null>
}

export class SuggestionService {
  constructor(
    private tickets: TicketAccess,
    private customers: CustomerLookup,
    private ai: ReplySuggester,
  ) {}

  async suggestReply(user: CurrentUser, ticketId: string) {
    if (user.role === 'customer') {
      throw new BusinessError('forbidden', 'Só atendentes e admins podem pedir sugestão')
    }
    const { customerId, title, description } = await this.tickets.getById(user, ticketId)
    const customer = await this.customers.findById(customerId)
    return this.ai.suggestReply({ customerName: customer ? customer.name : 'cliente', title, description })
  }
}
