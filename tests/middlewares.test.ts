import { describe, it, expect, afterEach, vi } from 'vitest'
import request from 'supertest'
import express from 'express'
import { errorHandler } from '../src/shared/middleware/error-handler.js'

vi.mock('../src/modules/urls/urls.service.js', () => ({
  createUrl: vi.fn(),
  findBySlug: vi.fn().mockReturnValue(undefined),
  listUrls: vi.fn().mockReturnValue([]),
}))

import { createApp } from '../src/app.js'

describe('not-found handler', () => {
  const app = createApp()

  it('returns 404 for an unknown route', async () => {
    const res = await request(app).get('/this-does-not-exist')
    expect(res.status).toBe(404)
  })

  it('returns JSON with error field', async () => {
    const res = await request(app).get('/this-does-not-exist')
    expect(res.body).toMatchObject({ error: 'Not Found' })
  })
})

describe('error handler', () => {
  const originalEnv = process.env.NODE_ENV

  afterEach(() => {
    process.env.NODE_ENV = originalEnv
  })

  function appWithThrow() {
    const a = express()
    a.get('/boom', () => { throw new Error('secret details') })
    a.use(errorHandler)
    return a
  }

  it('returns 500 when a route throws', async () => {
    const res = await request(appWithThrow()).get('/boom')
    expect(res.status).toBe(500)
  })

  it('returns a generic error body in production', async () => {
    process.env.NODE_ENV = 'production'
    const res = await request(appWithThrow()).get('/boom')
    expect(res.body).toMatchObject({ error: 'Internal Server Error' })
    expect(res.body).not.toHaveProperty('message')
  })

  it('includes error message in development', async () => {
    process.env.NODE_ENV = 'development'
    const res = await request(appWithThrow()).get('/boom')
    expect(res.body).toHaveProperty('message', 'secret details')
  })
})
