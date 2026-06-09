import { Router } from 'express'
import { authenticate } from '../../shared/middleware/authenticate.js'
import { getDashboard } from './dashboard.service.js'

export const dashboardRouter = Router()

dashboardRouter.get('/', authenticate, (req, res, next) => {
  const raw = req.query.days
  const days = raw === undefined ? 30 : parseInt(String(raw), 10)

  if (isNaN(days) || days < 1 || days > 90) {
    res.status(400).json({ error: 'Bad Request', message: '"days" must be between 1 and 90' })
    return
  }

  try {
    res.json(getDashboard(req.user!.userId, days))
  } catch (err) {
    next(err)
  }
})
