import { env } from '../config/env'
import { AiClient } from '../integrations/ai-client'
import { ticketRepository } from '../repositories/ticket-repository'

const aiClient = new AiClient({ mode: env.AI_MODE, apiKey: env.OPENAI_API_KEY })

async function runOnce() {
  const tickets = await ticketRepository.listPendingTriage(10)

  for (const ticket of tickets) {
    try {
      const result = await aiClient.classifyTicket(ticket)
      await ticketRepository.update(ticket.id, {
        category: result.category,
        priority: result.priority,
        triageStatus: 'done',
      })
      console.log(`chamado ${ticket.id} triado: ${result.category}/${result.priority}`)
    } catch (err) {
      console.log(`falha na triagem do chamado ${ticket.id}: ${err instanceof Error ? err.message : err}`)
      await ticketRepository.update(ticket.id, { triageStatus: 'failed' })
    }
  }
}

async function loop() {
  try {
    await runOnce()
  } catch (err) {
    console.log('erro no worker', err)
  }
  setTimeout(loop, env.TRIAGE_INTERVAL_MS)
}

console.log(`worker de triagem rodando a cada ${env.TRIAGE_INTERVAL_MS}ms`)
loop()
