import express from 'express'
import cors from 'cors'
import { env } from '../config/env'
import { attachmentRoutes } from './routes/attachments'
import { authRoutes } from './routes/auth'
import { healthRoutes } from './routes/health'
import { statsRoutes } from './routes/stats'
import { ticketRoutes } from './routes/tickets'
import { errorHandler, notFoundHandler } from './errors'
import type { Services } from './services'

export function createApp(services: Services) {
  const app = express()

  app.use(cors({ origin: env.WEB_ORIGIN }))
  app.use(express.json())

  app.use('/api/health', healthRoutes(services))
  app.use('/api/auth', authRoutes(services))
  app.use('/api/tickets', ticketRoutes(services))
  app.use('/api/attachments', attachmentRoutes(services))
  app.use('/api/stats', statsRoutes(services))

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
