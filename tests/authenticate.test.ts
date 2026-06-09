import { describe, it, expect } from 'vitest'
import request from 'supertest'
import express from 'express'
import jwt from 'jsonwebtoken'
import { authenticate } from '../src/shared/middleware/authenticate.js'

const SECRET = 'dev-secret-change-in-production'

function makeApp() {
  const app = express()
  app.get('/protected', authenticate, (req, res) => {
    res.json(req.user)
  })
  return app
}

function validToken() {
  return jwt.sign({ userId: 1, email: 'alice@example.com' }, SECRET)
}

function expiredToken() {
  return jwt.sign(
    { userId: 1, email: 'alice@example.com', exp: Math.floor(Date.now() / 1000) - 3600 },
    SECRET,
  )
}

describe('authenticate middleware', () => {
  const app = makeApp()

  it('passes through and attaches user when token is valid', async () => {
    const res = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${validToken()}`)

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ userId: 1, email: 'alice@example.com' })
  })

  it('returns 401 when Authorization header is absent', async () => {
    const res = await request(app).get('/protected')

    expect(res.status).toBe(401)
    expect(res.body).toMatchObject({ error: 'Unauthorized' })
  })

  it('returns 401 when header has no Bearer prefix', async () => {
    const res = await request(app)
      .get('/protected')
      .set('Authorization', validToken())

    expect(res.status).toBe(401)
  })

  it('returns 401 with an expired token', async () => {
    const res = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${expiredToken()}`)

    expect(res.status).toBe(401)
  })

  it('returns 401 with a malformed token', async () => {
    const res = await request(app)
      .get('/protected')
      .set('Authorization', 'Bearer this.is.garbage')

    expect(res.status).toBe(401)
  })

  it('returns 401 when token is signed with a different secret', async () => {
    const wrongToken = jwt.sign({ userId: 1, email: 'alice@example.com' }, 'wrong-secret')

    const res = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${wrongToken}`)

    expect(res.status).toBe(401)
  })
})
