import { describe, it, expect, vi, beforeEach } from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'

vi.mock('../src/modules/urls/urls.service.js', () => ({
  createUrl: vi.fn(),
  findBySlug: vi.fn(),
  listUrls: vi.fn(),
  listUserUrls: vi.fn(),
  deleteUrl: vi.fn(),
}))

vi.mock('../src/modules/clicks/clicks.repository.js', () => ({
  recordClick: vi.fn(),
}))

import { createApp } from '../src/app.js'
import * as urlsService from '../src/modules/urls/urls.service.js'


const SECRET = 'dev-secret-change-in-production'

function makeToken(userId = 1) {
  return jwt.sign({ userId, email: 'test@example.com' }, SECRET)
}

const mockUrl = {
  id: 1,
  slug: 'abc123',
  target: 'https://example.com',
  userId: 1,
  createdAt: '2024-01-01T00:00:00',
}

describe('POST /urls', () => {
  const app = createApp()

  beforeEach(() => vi.clearAllMocks())

  it('returns 201 with the created URL when authenticated', async () => {
    vi.mocked(urlsService.createUrl).mockReturnValue(mockUrl)

    const res = await request(app)
      .post('/urls')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ target: 'https://example.com' })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ slug: 'abc123', target: 'https://example.com' })
    expect(urlsService.createUrl).toHaveBeenCalledWith('https://example.com', 1)
  })

  it('returns 401 when no token is provided', async () => {
    const res = await request(app).post('/urls').send({ target: 'https://example.com' })

    expect(res.status).toBe(401)
    expect(urlsService.createUrl).not.toHaveBeenCalled()
  })

  it('returns 400 when target is missing', async () => {
    const res = await request(app)
      .post('/urls')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({})

    expect(res.status).toBe(400)
    expect(urlsService.createUrl).not.toHaveBeenCalled()
  })

  it('returns 400 when target is blank', async () => {
    const res = await request(app)
      .post('/urls')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ target: '   ' })

    expect(res.status).toBe(400)
  })
})

describe('GET /urls', () => {
  const app = createApp()

  beforeEach(() => vi.clearAllMocks())

  it('returns 200 with list of URLs (public — no auth required)', async () => {
    vi.mocked(urlsService.listUrls).mockReturnValue([mockUrl])

    const res = await request(app).get('/urls')

    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0]).toMatchObject({ slug: 'abc123' })
  })

  it('returns empty array when no URLs exist', async () => {
    vi.mocked(urlsService.listUrls).mockReturnValue([])

    const res = await request(app).get('/urls')

    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })
})

describe('DELETE /urls/:slug', () => {
  const app = createApp()

  beforeEach(() => vi.clearAllMocks())

  it('returns 204 when owner deletes their URL', async () => {
    vi.mocked(urlsService.deleteUrl).mockReturnValue(undefined)

    const res = await request(app)
      .delete('/urls/abc123')
      .set('Authorization', `Bearer ${makeToken(1)}`)

    expect(res.status).toBe(204)
    expect(urlsService.deleteUrl).toHaveBeenCalledWith('abc123', 1)
  })

  it('returns 401 when no token is provided', async () => {
    const res = await request(app).delete('/urls/abc123')

    expect(res.status).toBe(401)
    expect(urlsService.deleteUrl).not.toHaveBeenCalled()
  })

  it('returns 403 when user does not own the URL', async () => {
    vi.mocked(urlsService.deleteUrl).mockImplementation(() => {
      throw Object.assign(new Error('You do not own this URL'), { status: 403 })
    })

    const res = await request(app)
      .delete('/urls/abc123')
      .set('Authorization', `Bearer ${makeToken(2)}`)

    expect(res.status).toBe(403)
    expect(res.body).toMatchObject({ error: 'Forbidden' })
  })

  it('returns 404 when the slug does not exist', async () => {
    vi.mocked(urlsService.deleteUrl).mockImplementation(() => {
      throw Object.assign(new Error('URL not found'), { status: 404 })
    })

    const res = await request(app)
      .delete('/urls/no-such-slug')
      .set('Authorization', `Bearer ${makeToken()}`)

    expect(res.status).toBe(404)
  })
})

describe('GET /urls/mine', () => {
  const app = createApp()

  beforeEach(() => vi.clearAllMocks())

  it('returns 200 with only the authenticated user URLs', async () => {
    const userUrl = { ...mockUrl, userId: 1 }
    vi.mocked(urlsService.listUserUrls).mockReturnValue([userUrl])

    const res = await request(app)
      .get('/urls/mine')
      .set('Authorization', `Bearer ${makeToken(1)}`)

    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0]).toMatchObject({ slug: 'abc123', userId: 1 })
    expect(urlsService.listUserUrls).toHaveBeenCalledWith(1)
  })

  it('returns 200 with empty array when user has no URLs', async () => {
    vi.mocked(urlsService.listUserUrls).mockReturnValue([])

    const res = await request(app)
      .get('/urls/mine')
      .set('Authorization', `Bearer ${makeToken(1)}`)

    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('returns 401 when no token is provided', async () => {
    const res = await request(app).get('/urls/mine')

    expect(res.status).toBe(401)
    expect(urlsService.listUserUrls).not.toHaveBeenCalled()
  })

  it('returns 401 when token is invalid', async () => {
    const res = await request(app)
      .get('/urls/mine')
      .set('Authorization', 'Bearer token-invalido')

    expect(res.status).toBe(401)
    expect(urlsService.listUserUrls).not.toHaveBeenCalled()
  })

  it('returns only URLs belonging to the requesting user', async () => {
    const user1Url = { ...mockUrl, id: 1, userId: 1 }
    vi.mocked(urlsService.listUserUrls).mockReturnValue([user1Url])

    const res = await request(app)
      .get('/urls/mine')
      .set('Authorization', `Bearer ${makeToken(1)}`)

    expect(res.body.every((u: { userId: number }) => u.userId === 1)).toBe(true)
    expect(urlsService.listUserUrls).toHaveBeenCalledWith(1)
  })
})

describe('GET /:slug', () => {
  const app = createApp()

  beforeEach(() => vi.clearAllMocks())

  it('redirects 302 to target (public — no auth required)', async () => {
    vi.mocked(urlsService.findBySlug).mockReturnValue(mockUrl)

    const res = await request(app).get('/abc123')

    expect(res.status).toBe(302)
    expect(res.headers.location).toBe('https://example.com')
  })

  it('returns 404 when slug does not exist', async () => {
    vi.mocked(urlsService.findBySlug).mockReturnValue(undefined)

    const res = await request(app).get('/no-such-slug')

    expect(res.status).toBe(404)
  })
})
