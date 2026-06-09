import { Router } from 'express'
import { register, login, refreshAccessToken, logoutUser } from './auth.service.js'

export const authRouter = Router()

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function badRequest(res: import('express').Response, message: string) {
  res.status(400).json({ error: 'Bad Request', message })
}

authRouter.post('/register', async (req, res, next) => {
  const { email, password, name } = req.body as Record<string, unknown>

  if (!email || typeof email !== 'string' || !email.trim()) {
    badRequest(res, '"email" is required'); return
  }
  if (!EMAIL_RE.test(email.trim())) {
    badRequest(res, '"email" must be a valid email address'); return
  }
  if (!password || typeof password !== 'string') {
    badRequest(res, '"password" is required'); return
  }
  if (password.length < 8) {
    badRequest(res, '"password" must be at least 8 characters'); return
  }
  if (!name || typeof name !== 'string' || !name.trim()) {
    badRequest(res, '"name" is required'); return
  }

  try {
    const result = await register(email.trim(), password, name.trim())
    res.status(201).json(result)
  } catch (err) {
    const e = err as { status?: number; message: string }
    if (e.status === 409) {
      res.status(409).json({ error: 'Conflict', message: e.message }); return
    }
    next(err)
  }
})

authRouter.post('/login', async (req, res, next) => {
  const { email, password } = req.body as Record<string, unknown>

  if (!email || typeof email !== 'string' || !email.trim()) {
    badRequest(res, '"email" is required'); return
  }
  if (!password || typeof password !== 'string' || !password) {
    badRequest(res, '"password" is required'); return
  }

  try {
    const result = await login(email.trim(), password)
    res.json(result)
  } catch (err) {
    const e = err as { status?: number; message: string }
    if (e.status === 401) {
      res.status(401).json({ error: 'Unauthorized', message: e.message }); return
    }
    next(err)
  }
})

authRouter.post('/refresh', (req, res, next) => {
  const { refreshToken } = req.body as Record<string, unknown>
  if (!refreshToken || typeof refreshToken !== 'string') {
    res.status(401).json({ error: 'Unauthorized', message: '"refreshToken" is required' }); return
  }
  try {
    const result = refreshAccessToken(refreshToken)
    res.json(result)
  } catch (err) {
    const e = err as { status?: number; message: string }
    if (e.status === 401) {
      res.status(401).json({ error: 'Unauthorized', message: e.message }); return
    }
    next(err)
  }
})

authRouter.post('/logout', (req, res) => {
  const { refreshToken } = req.body as Record<string, unknown>
  if (refreshToken && typeof refreshToken === 'string') {
    logoutUser(refreshToken)
  }
  res.status(204).end()
})
