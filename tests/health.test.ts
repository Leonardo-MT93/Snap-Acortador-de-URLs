import { describe, it, expect } from 'vitest'
import request from 'supertest'
import { createApp } from '../src/app.js'

describe('GET /health', () => {
  const app = createApp()

  it('responds with status 200', async () => {
    const res = await request(app).get('/health')
    expect(res.status).toBe(200)
  })

  it('returns { status: "ok" }', async () => {
    const res = await request(app).get('/health')
    expect(res.body).toEqual({ status: 'ok' })
  })
})
