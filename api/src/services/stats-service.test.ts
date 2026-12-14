import { describe, expect, it } from 'vitest'
import type { StatsRepository } from '../repositories/stats-repository'
import { StatsService } from './stats-service'

const empty: StatsRepository = {
  countByStatus: async () => [],
  countByCategory: async () => [],
  countByPriority: async () => [],
}

describe('StatsService', () => {
  it('devolve zero em todas as contagens quando não há chamado', async () => {
    expect(await new StatsService(empty).getStats()).toEqual({
      byStatus: { open: 0, in_progress: 0, resolved: 0 },
      byCategory: { billing: 0, technical: 0, account: 0, other: 0, untriaged: 0 },
      byPriority: { low: 0, medium: 0, high: 0, urgent: 0, untriaged: 0 },
    })
  })

  it('soma em untriaged o chamado sem categoria ou sem prioridade', async () => {
    const service = new StatsService({
      countByStatus: async () => [
        { value: 'open', count: 4 },
        { value: 'resolved', count: 1 },
      ],
      countByCategory: async () => [
        { value: null, count: 3 },
        { value: 'billing', count: 2 },
      ],
      countByPriority: async () => [
        { value: 'urgent', count: 1 },
        { value: null, count: 4 },
      ],
    })
    expect(await service.getStats()).toEqual({
      byStatus: { open: 4, in_progress: 0, resolved: 1 },
      byCategory: { billing: 2, technical: 0, account: 0, other: 0, untriaged: 3 },
      byPriority: { low: 0, medium: 0, high: 0, urgent: 1, untriaged: 4 },
    })
  })
})
