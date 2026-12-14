import { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../../config/env'
import { BusinessError } from '../../domain/errors'
import type { CurrentUser, Role } from '../../domain/ticket'

declare module 'express-serve-static-core' {
  interface Request {
    user?: CurrentUser
  }
}

/** Quem fez a requisição. Só vale depois de `requireAuth`. */
export function currentUser(req: Request): CurrentUser {
  if (!req.user) throw new Error('rota sem requireAuth')
  return req.user
}

export function signToken(user: CurrentUser) {
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, { expiresIn: '8h' })
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    return next(new BusinessError('unauthorized', 'Token ausente'))
  }
  try {
    const payload = jwt.verify(header.slice(7), env.JWT_SECRET) as { sub: string; role: Role }
    req.user = { id: payload.sub, role: payload.role }
  } catch {
    return next(new BusinessError('unauthorized', 'Token inválido'))
  }
  next()
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new BusinessError('forbidden', 'Sem permissão'))
    }
    next()
  }
}
