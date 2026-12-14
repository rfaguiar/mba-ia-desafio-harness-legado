import { PrismaClient } from '@prisma/client'
import { env } from '../config/env'

export const prisma = new PrismaClient({
  datasources: { db: { url: env.DATABASE_URL } },
  log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
})

/** Falha quando o banco não responde. */
export async function checkDatabase() {
  await prisma.$queryRaw`SELECT 1`
}
