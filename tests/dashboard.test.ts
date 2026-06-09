import { describe, it, expect, vi, beforeEach } from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'

vi.mock('../src/modules/dashboard/dashboard.service.js', () => ({
  getDashboard: vi.fn(),
}))

import { createApp } from '../src/app.js'
import * as dashboardService from '../src/modules/dashboard/dashboard.service.js'

const SECRET = 'dev-secret-change-in-production'

function makeToken(userId = 1) {
  return jwt.sign({ userId, email: 'test@example.com' }, SECRET)
}

const mockDashboard = {
  totals: { urls: 3, clicks: 42, urlsThisMonth: 1, clicksThisMonth: 10 },
  clicksPerDay: [
    { date: '2026-06-08', clicks: 0 },
    { date: '2026-06-09', clicks: 5 },
  ],
  period: { days: 30, from: '2026-05-10', to: '2026-06-09' },
}

describe('GET /dashboard', () => {
  const app = createApp()

  beforeEach(() => vi.clearAllMocks())

  it('returns 401 when no token is provided', async () => {
    const res = await request(app).get('/dashboard')

    expect(res.status).toBe(401)
    expect(dashboardService.getDashboard).not.toHaveBeenCalled()
  })

  it('returns 401 when token is invalid', async () => {
    const res = await request(app)
      .get('/dashboard')
      .set('Authorization', 'Bearer not-a-real-token')

    expect(res.status).toBe(401)
    expect(dashboardService.getDashboard).not.toHaveBeenCalled()
  })

  it('returns 200 with dashboard data when authenticated', async () => {
    vi.mocked(dashboardService.getDashboard).mockReturnValue(mockDashboard)

    const res = await request(app)
      .get('/dashboard')
      .set('Authorization', `Bearer ${makeToken(1)}`)

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      totals: { urls: 3, clicks: 42 },
      period: { days: 30 },
    })
    expect(res.body.clicksPerDay).toHaveLength(2)
    expect(dashboardService.getDashboard).toHaveBeenCalledWith(1, 30)
  })

  it('passes the ?days param to the service', async () => {
    vi.mocked(dashboardService.getDashboard).mockReturnValue(mockDashboard)

    await request(app)
      .get('/dashboard?days=7')
      .set('Authorization', `Bearer ${makeToken(1)}`)

    expect(dashboardService.getDashboard).toHaveBeenCalledWith(1, 7)
  })

  it('returns 400 when days is not a number', async () => {
    const res = await request(app)
      .get('/dashboard?days=abc')
      .set('Authorization', `Bearer ${makeToken()}`)

    expect(res.status).toBe(400)
    expect(res.body).toMatchObject({ error: 'Bad Request' })
    expect(dashboardService.getDashboard).not.toHaveBeenCalled()
  })

  it('returns 400 when days is out of range', async () => {
    const res = await request(app)
      .get('/dashboard?days=91')
      .set('Authorization', `Bearer ${makeToken()}`)

    expect(res.status).toBe(400)
  })
})
