import { Router } from 'express'
import { createUrl, listUrls, listUserUrls, deleteUrl } from './urls.service.js'
import { authenticate } from '../../shared/middleware/authenticate.js'

export const urlsRouter = Router()

urlsRouter.post('/', authenticate, (req, res, next) => {
  const { target } = req.body as { target?: unknown }
  if (!target || typeof target !== 'string' || !target.trim()) {
    res.status(400).json({ error: 'Bad Request', message: '"target" is required' })
    return
  }
  try {
    const url = createUrl(target.trim(), req.user!.userId)
    res.status(201).json(url)
  } catch (err) {
    next(err)
  }
})

urlsRouter.get('/', (_req, res) => {
  res.json(listUrls())
})

urlsRouter.get('/mine', authenticate, (req, res) => {
  res.json(listUserUrls(req.user!.userId))
})

urlsRouter.delete('/:slug', authenticate, (req, res, next) => {
  try {
    deleteUrl(req.params.slug, req.user!.userId)
    res.status(204).end()
  } catch (err) {
    const e = err as { status?: number; message: string }
    if (e.status === 404) {
      res.status(404).json({ error: 'Not Found', message: e.message }); return
    }
    if (e.status === 403) {
      res.status(403).json({ error: 'Forbidden', message: e.message }); return
    }
    next(err)
  }
})
