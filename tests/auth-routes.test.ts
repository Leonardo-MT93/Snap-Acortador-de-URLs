import { describe, it, expect, vi, beforeEach } from 'vitest'
import request from 'supertest'

vi.mock('../src/modules/auth/auth.service.js', () => ({
  register: vi.fn(),
  login: vi.fn(),
  refreshAccessToken: vi.fn(),
  logoutUser: vi.fn(),
}))

vi.mock('../src/modules/urls/urls.service.js', () => ({
  createUrl: vi.fn(),
  findBySlug: vi.fn().mockReturnValue(undefined),
  listUrls: vi.fn().mockReturnValue([]),
}))

import { createApp } from '../src/app.js'
import * as authService from '../src/modules/auth/auth.service.js'

const app = createApp()

const mockResult = {
  token: 'jwt.token.here',
  refreshToken: 'refresh.token.here',
  userId: 1,
  email: 'alice@example.com',
  name: 'Alice',
  createdAt: '2024-01-01T00:00:00',
}

describe('POST /auth/register', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 201 with token and user on valid input', async () => {
    vi.mocked(authService.register).mockResolvedValue(mockResult)

    const res = await request(app).post('/auth/register').send({
      email: 'alice@example.com',
      password: 'securepass',
      name: 'Alice',
    })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ token: expect.any(String), userId: 1, email: 'alice@example.com' })
    expect(authService.register).toHaveBeenCalledWith('alice@example.com', 'securepass', 'Alice')
  })

  it('returns 400 when email is missing', async () => {
    const res = await request(app).post('/auth/register').send({ password: 'securepass', name: 'Alice' })
    expect(res.status).toBe(400)
    expect(res.body.message).toMatch(/email/)
    expect(authService.register).not.toHaveBeenCalled()
  })

  it('returns 400 when email format is invalid', async () => {
    const res = await request(app).post('/auth/register').send({
      email: 'not-an-email',
      password: 'securepass',
      name: 'Alice',
    })
    expect(res.status).toBe(400)
    expect(res.body.message).toMatch(/valid email/)
  })

  it('returns 400 when password is shorter than 8 characters', async () => {
    const res = await request(app).post('/auth/register').send({
      email: 'alice@example.com',
      password: 'short',
      name: 'Alice',
    })
    expect(res.status).toBe(400)
    expect(res.body.message).toMatch(/8 characters/)
  })

  it('returns 400 when name is missing', async () => {
    const res = await request(app).post('/auth/register').send({
      email: 'alice@example.com',
      password: 'securepass',
    })
    expect(res.status).toBe(400)
    expect(res.body.message).toMatch(/name/)
  })

  it('returns 409 when email is already registered', async () => {
    vi.mocked(authService.register).mockRejectedValue(
      Object.assign(new Error('Email already registered'), { status: 409 }),
    )

    const res = await request(app).post('/auth/register').send({
      email: 'alice@example.com',
      password: 'securepass',
      name: 'Alice',
    })

    expect(res.status).toBe(409)
    expect(res.body).toMatchObject({ error: 'Conflict' })
  })
})

describe('POST /auth/login', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 200 with token and user on valid credentials', async () => {
    vi.mocked(authService.login).mockResolvedValue(mockResult)

    const res = await request(app).post('/auth/login').send({
      email: 'alice@example.com',
      password: 'securepass',
    })

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ token: expect.any(String), userId: 1, email: 'alice@example.com' })
    expect(authService.login).toHaveBeenCalledWith('alice@example.com', 'securepass')
  })

  it('returns 400 when email is missing', async () => {
    const res = await request(app).post('/auth/login').send({ password: 'securepass' })
    expect(res.status).toBe(400)
    expect(res.body.message).toMatch(/email/)
    expect(authService.login).not.toHaveBeenCalled()
  })

  it('returns 400 when password is missing', async () => {
    const res = await request(app).post('/auth/login').send({ email: 'alice@example.com' })
    expect(res.status).toBe(400)
    expect(res.body.message).toMatch(/password/)
  })

  it('returns 401 on wrong password', async () => {
    vi.mocked(authService.login).mockRejectedValue(
      Object.assign(new Error('Invalid credentials'), { status: 401 }),
    )

    const res = await request(app).post('/auth/login').send({
      email: 'alice@example.com',
      password: 'wrongpass',
    })

    expect(res.status).toBe(401)
    expect(res.body).toMatchObject({ error: 'Unauthorized' })
  })

  it('returns 401 when email does not exist', async () => {
    vi.mocked(authService.login).mockRejectedValue(
      Object.assign(new Error('Invalid credentials'), { status: 401 }),
    )

    const res = await request(app).post('/auth/login').send({
      email: 'nobody@example.com',
      password: 'securepass',
    })

    expect(res.status).toBe(401)
  })
})

describe('POST /auth/refresh', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 200 with new access token when refresh token is valid', async () => {
    vi.mocked(authService.refreshAccessToken).mockReturnValue({ token: 'new.jwt.token' })

    const res = await request(app)
      .post('/auth/refresh')
      .send({ refreshToken: 'valid-refresh-token' })

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ token: expect.any(String) })
    expect(authService.refreshAccessToken).toHaveBeenCalledWith('valid-refresh-token')
  })

  it('returns 401 when refreshToken is missing from body', async () => {
    const res = await request(app).post('/auth/refresh').send({})

    expect(res.status).toBe(401)
    expect(res.body).toMatchObject({ error: 'Unauthorized' })
    expect(authService.refreshAccessToken).not.toHaveBeenCalled()
  })

  it('returns 401 when refresh token is not found in DB', async () => {
    vi.mocked(authService.refreshAccessToken).mockImplementation(() => {
      throw Object.assign(new Error('Invalid refresh token'), { status: 401 })
    })

    const res = await request(app)
      .post('/auth/refresh')
      .send({ refreshToken: 'unknown-token' })

    expect(res.status).toBe(401)
    expect(res.body).toMatchObject({ error: 'Unauthorized' })
  })

  it('returns 401 when refresh token is expired', async () => {
    vi.mocked(authService.refreshAccessToken).mockImplementation(() => {
      throw Object.assign(new Error('Refresh token expired'), { status: 401 })
    })

    const res = await request(app)
      .post('/auth/refresh')
      .send({ refreshToken: 'expired-token' })

    expect(res.status).toBe(401)
    expect(res.body.message).toMatch(/expired/)
  })
})

describe('POST /auth/logout', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 204 and revokes the refresh token', async () => {
    vi.mocked(authService.logoutUser).mockReturnValue(undefined)

    const res = await request(app)
      .post('/auth/logout')
      .send({ refreshToken: 'valid-refresh-token' })

    expect(res.status).toBe(204)
    expect(authService.logoutUser).toHaveBeenCalledWith('valid-refresh-token')
  })

  it('returns 204 even when refreshToken is missing (idempotent)', async () => {
    const res = await request(app).post('/auth/logout').send({})

    expect(res.status).toBe(204)
    expect(authService.logoutUser).not.toHaveBeenCalled()
  })

  it('returns 204 even when refresh token does not exist (idempotent)', async () => {
    vi.mocked(authService.logoutUser).mockReturnValue(undefined)

    const res = await request(app)
      .post('/auth/logout')
      .send({ refreshToken: 'already-deleted-token' })

    expect(res.status).toBe(204)
  })
})
