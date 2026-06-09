import express from 'express'
import cors from 'cors'
import { requestLogger } from './shared/middleware/request-logger.js'
import { notFound } from './shared/middleware/not-found.js'
import { errorHandler } from './shared/middleware/error-handler.js'
import { urlsRouter } from './modules/urls/urls.router.js'
import { authRouter } from './modules/auth/auth.router.js'
import { dashboardRouter } from './modules/dashboard/dashboard.router.js'
import { findBySlug } from './modules/urls/urls.service.js'
import { recordClick } from './modules/clicks/clicks.repository.js'

export function createApp() {
  const app = express()

  app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:5174'], credentials: true }))
  app.use(requestLogger)
  app.use(express.json())

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.use('/auth', authRouter)
  app.use('/urls', urlsRouter)
  app.use('/dashboard', dashboardRouter)

  app.get('/:slug', (req, res, next) => {
    const url = findBySlug(req.params.slug)
    if (!url) { next(); return }
    try { recordClick(url.id) } catch { /* never block the redirect */ }
    res.redirect(302, url.target)
  })

  app.use(notFound)
  app.use(errorHandler)

  return app
}
