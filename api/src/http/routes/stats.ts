import { Router } from 'express'
import { asyncHandler } from '../errors'
import { requireAuth, requireRole } from '../middlewares/auth'
import type { Services } from '../services'

export function statsRoutes({ stats }: Pick<Services, 'stats'>) {
  const router = Router()

  router.get(
    '/',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (_req, res) => {
      res.json(await stats.getStats())
    }),
  )

  return router
}
