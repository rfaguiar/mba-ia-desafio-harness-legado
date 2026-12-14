import type { AttachmentService } from '../services/attachment-service'
import type { AuthService } from '../services/auth-service'
import type { StatsService } from '../services/stats-service'
import type { SuggestionService } from '../services/suggestion-service'
import type { TicketService } from '../services/ticket-service'

/** Só os métodos públicos, para um objeto simples poder ficar no lugar da classe nos testes. */
type PublicMethods<T> = Pick<T, keyof T>

/** O que as rotas usam. Elas recebem tudo pronto e não sabem como cada serviço é montado. */
export type Services = {
  auth: PublicMethods<AuthService>
  tickets: PublicMethods<TicketService>
  attachments: PublicMethods<AttachmentService>
  suggestions: PublicMethods<SuggestionService>
  stats: PublicMethods<StatsService>
  checkDatabase(): Promise<void>
}
