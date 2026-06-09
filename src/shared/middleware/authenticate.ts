import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-in-production'

const UNAUTHORIZED = { error: 'Unauthorized', message: 'Missing or invalid token' }

export const authenticate: RequestHandler = (req, res, next) => {
  const auth = req.headers.authorization

  if (!auth || !auth.startsWith('Bearer ')) {
    res.status(401).json(UNAUTHORIZED)
    return
  }

  const token = auth.slice(7)

  try {
    const payload = jwt.verify(token, JWT_SECRET) as { userId: number; email: string }
    req.user = { userId: payload.userId, email: payload.email }
    next()
  } catch {
    res.status(401).json(UNAUTHORIZED)
  }
}
