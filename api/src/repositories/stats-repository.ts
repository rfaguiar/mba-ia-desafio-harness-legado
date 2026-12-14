import type { TicketCategory, TicketPriority, TicketStatus } from '../domain/ticket'
import { prisma } from './prisma'

/** Quantos chamados têm cada valor. `null` são os que ainda não têm nenhum. */
type Count<Value> = { value: Value; count: number }

export interface StatsRepository {
  countByStatus(): Promise<Count<TicketStatus>[]>
  countByCategory(): Promise<Count<TicketCategory | null>[]>
  countByPriority(): Promise<Count<TicketPriority | null>[]>
}

class PrismaStatsRepository implements StatsRepository {
  async countByStatus() {
    const rows = await prisma.ticket.groupBy({ by: ['status'], _count: { _all: true } })
    return rows.map((row) => ({ value: row.status, count: row._count._all }))
  }

  async countByCategory() {
    const rows = await prisma.ticket.groupBy({ by: ['category'], _count: { _all: true } })
    return rows.map((row) => ({ value: row.category, count: row._count._all }))
  }

  async countByPriority() {
    const rows = await prisma.ticket.groupBy({ by: ['priority'], _count: { _all: true } })
    return rows.map((row) => ({ value: row.priority, count: row._count._all }))
  }
}

export const statsRepository = new PrismaStatsRepository()
