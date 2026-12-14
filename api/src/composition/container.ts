import { env } from '../config/env'
import type { Services } from '../http/services'
import { AiClient } from '../integrations/ai-client'
import { attachmentRepository } from '../repositories/attachment-repository'
import { checkDatabase } from '../repositories/prisma'
import { replyRepository } from '../repositories/reply-repository'
import { statsRepository } from '../repositories/stats-repository'
import { ticketRepository } from '../repositories/ticket-repository'
import { userRepository } from '../repositories/user-repository'
import { AttachmentService } from '../services/attachment-service'
import { AuthService } from '../services/auth-service'
import { StatsService } from '../services/stats-service'
import { SuggestionService } from '../services/suggestion-service'
import { TicketService } from '../services/ticket-service'

const aiClient = new AiClient({ mode: env.AI_MODE, apiKey: env.OPENAI_API_KEY })
const tickets = new TicketService(ticketRepository, replyRepository)

/** O único lugar que conhece todas as partes da API. O worker é outro processo e não passa por aqui. */
export const services: Services = {
  auth: new AuthService(userRepository),
  tickets,
  attachments: new AttachmentService(attachmentRepository, tickets, env.UPLOAD_DIR),
  suggestions: new SuggestionService(tickets, userRepository, aiClient),
  stats: new StatsService(statsRepository),
  checkDatabase,
}
