import { Router } from 'express'
import { asyncHandler } from '../errors'
import { requireAuth, requireRole } from '../middlewares/auth'
import { StatsService } from '../../services/stats-service'
import { statsRepository } from '../../repositories/stats-repository'

const router = Router()
const statsService = new StatsService(statsRepository)

router.get(
  '/',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    res.json(await statsService.getStats())
  }),
)

export default router
