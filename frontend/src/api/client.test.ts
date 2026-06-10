import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
import {
  loginUser,
  registerUser,
  logoutUser,
  refreshAccessToken,
  apiFetch,
  createUrl,
  getUserUrls,
  deleteUrl,
  getDashboardData,
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  USER_KEY,
} from './client'

function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function emptyRes(status: number): Response {
  return new Response(null, { status })
}

const mockFetch = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', mockFetch)
  localStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

const AUTH_RESULT = {
  token: 'access-token',
  refreshToken: 'refresh-token',
  userId: 1,
  email: 'user@example.com',
  name: 'Alice',
  createdAt: '2026-01-01T00:00:00',
}

describe('loginUser', () => {
  it('calls POST /auth/login with correct body', async () => {
    mockFetch.mockResolvedValueOnce(jsonRes(200, AUTH_RESULT))

    const result = await loginUser('user@example.com', 'password123')

    expect(mockFetch).toHaveBeenCalledOnce()
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit]
    expect(url).toContain('/auth/login')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({
      email: 'user@example.com',
      password: 'password123',
    })
    expect(result).toEqual(AUTH_RESULT)
  })

  it('throws with status 401 on invalid credentials', async () => {
    mockFetch.mockResolvedValueOnce(jsonRes(401, { message: 'Invalid credentials' }))

    await expect(loginUser('bad@example.com', 'wrong')).rejects.toMatchObject({ status: 401 })
  })
})

describe('registerUser', () => {
  it('calls POST /auth/register with correct body', async () => {
    mockFetch.mockResolvedValueOnce(jsonRes(201, AUTH_RESULT))

    await registerUser('user@example.com', 'password123', 'Alice')

    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit]
    expect(url).toContain('/auth/register')
    expect(JSON.parse(init.body as string)).toEqual({
      email: 'user@example.com',
      password: 'password123',
      name: 'Alice',
    })
  })

  it('throws with status 409 on duplicate email', async () => {
    mockFetch.mockResolvedValueOnce(jsonRes(409, { message: 'Email already registered' }))

    await expect(registerUser('dup@example.com', 'password123', 'Alice')).rejects.toMatchObject({
      status: 409,
    })
  })
})

describe('logoutUser', () => {
  it('calls POST /auth/logout with the refresh token in body', async () => {
    mockFetch.mockResolvedValueOnce(emptyRes(204))

    await logoutUser('my-refresh-token')

    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit]
    expect(url).toContain('/auth/logout')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({ refreshToken: 'my-refresh-token' })
  })
})

describe('refreshAccessToken', () => {
  it('calls POST /auth/refresh with the stored refresh token', async () => {
    localStorage.setItem(REFRESH_TOKEN_KEY, 'stored-rt')
    mockFetch.mockResolvedValueOnce(jsonRes(200, { token: 'new-access-token' }))

    const token = await refreshAccessToken()

    expect(token).toBe('new-access-token')
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBe('new-access-token')
  })

  it('throws when no refresh token is stored', async () => {
    await expect(refreshAccessToken()).rejects.toThrow()
  })

  it('throws when the server rejects the refresh token', async () => {
    localStorage.setItem(REFRESH_TOKEN_KEY, 'expired-rt')
    mockFetch.mockResolvedValueOnce(jsonRes(401, { message: 'Invalid refresh token' }))

    await expect(refreshAccessToken()).rejects.toThrow()
  })
})

describe('apiFetch — Authorization header', () => {
  it('adds Authorization header when access token is in localStorage', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'my-token')
    mockFetch.mockResolvedValueOnce(jsonRes(200, { ok: true }))

    await apiFetch('/some-endpoint')

    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit]
    expect((init.headers as Record<string, string>)['Authorization']).toBe('Bearer my-token')
  })

  it('does not add Authorization header when no token in localStorage', async () => {
    mockFetch.mockResolvedValueOnce(jsonRes(200, { ok: true }))

    await apiFetch('/some-endpoint')

    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit]
    expect((init.headers as Record<string, string>)['Authorization']).toBeUndefined()
  })
})

describe('apiFetch — 401 interceptor', () => {
  it('does NOT intercept 401 when no access token was sent (public endpoint)', async () => {
    // Simulates login/register with wrong credentials — no token in localStorage
    mockFetch.mockResolvedValueOnce(jsonRes(401, { message: 'Invalid credentials' }))

    const err = await apiFetch('/auth/login', { method: 'POST' }).catch((e) => e)

    expect(err.status).toBe(401)
    expect(err.message).toBe('Invalid credentials')
    // Only one fetch call — no refresh attempt
    expect(mockFetch).toHaveBeenCalledTimes(1)
  })

  it('retries the request after a successful token refresh on 401', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'expired-token')
    localStorage.setItem(REFRESH_TOKEN_KEY, 'valid-rt')

    mockFetch
      .mockResolvedValueOnce(jsonRes(401, { message: 'Unauthorized' })) // original request
      .mockResolvedValueOnce(jsonRes(200, { token: 'new-token' })) // refresh
      .mockResolvedValueOnce(jsonRes(200, { data: 'success' })) // retry

    const result = await apiFetch<{ data: string }>('/protected')

    expect(result).toEqual({ data: 'success' })
    expect(mockFetch).toHaveBeenCalledTimes(3)
    const [, retryInit] = mockFetch.mock.calls[2] as [string, RequestInit]
    expect((retryInit.headers as Record<string, string>)['Authorization']).toBe('Bearer new-token')
  })

  it('clears session and redirects to /login when refresh fails', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'expired-token')
    localStorage.setItem(REFRESH_TOKEN_KEY, 'expired-rt')
    localStorage.setItem(USER_KEY, JSON.stringify({ userId: 1 }))

    const mockLocation = { href: '' }
    vi.stubGlobal('window', { ...window, location: mockLocation })

    mockFetch
      .mockResolvedValueOnce(jsonRes(401, { message: 'Unauthorized' })) // original
      .mockResolvedValueOnce(jsonRes(401, { message: 'Refresh failed' })) // refresh fails

    await expect(apiFetch('/protected')).rejects.toMatchObject({ status: 401 })

    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull()
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull()
    expect(localStorage.getItem(USER_KEY)).toBeNull()
    expect(mockLocation.href).toBe('/login')
  })

  it('deduplicates concurrent 401 refresh calls', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'expired-token')
    localStorage.setItem(REFRESH_TOKEN_KEY, 'valid-rt')

    let refreshCount = 0
    let protectedCallIndex = 0

    mockFetch.mockImplementation(async (url: string) => {
      if ((url as string).includes('/auth/refresh')) {
        refreshCount++
        // Small delay so both originals have time to fail before the refresh resolves
        await new Promise((r) => setTimeout(r, 20))
        return jsonRes(200, { token: 'new-token' })
      }
      if ((url as string).includes('/protected')) {
        const callN = ++protectedCallIndex
        // First two calls are the original requests → 401
        // Remaining calls are retries after refresh → 200
        return callN <= 2
          ? jsonRes(401, { message: 'Unauthorized' })
          : jsonRes(200, { data: 'ok' })
      }
      return jsonRes(200, {})
    })

    await Promise.all([apiFetch('/protected'), apiFetch('/protected')])

    expect(refreshCount).toBe(1)
  })
})

describe('createUrl', () => {
  it('calls POST /urls with the target and auth header', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'my-token')

    const created = {
      id: 1,
      slug: 'abc123',
      target: 'https://example.com',
      userId: 1,
      createdAt: '2026-01-01T00:00:00',
    }
    mockFetch.mockResolvedValueOnce(jsonRes(201, created))

    const result = await createUrl('https://example.com')

    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit]
    expect(url).toContain('/urls')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({ target: 'https://example.com' })
    expect((init.headers as Record<string, string>)['Authorization']).toBe('Bearer my-token')
    expect(result).toEqual(created)
  })

  it('throws with status 400 when the server rejects the URL', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'my-token')
    mockFetch.mockResolvedValueOnce(jsonRes(400, { message: 'Invalid URL' }))

    await expect(createUrl('not-a-url')).rejects.toMatchObject({ status: 400 })
  })

  it('throws when not authenticated and refresh is unavailable', async () => {
    // No access token and no refresh token — the 401 propagates directly
    mockFetch.mockResolvedValueOnce(jsonRes(401, { message: 'Unauthorized' }))

    await expect(createUrl('https://example.com')).rejects.toMatchObject({ status: 401 })
  })
})

describe('apiFetch — 204 No Content', () => {
  it('returns undefined for 204 responses', async () => {
    mockFetch.mockResolvedValueOnce(emptyRes(204))

    const result = await apiFetch('/some-endpoint', { method: 'DELETE' })
    expect(result).toBeUndefined()
  })
})

describe('getUserUrls', () => {
  it('calls GET /urls/mine with auth header and returns URL array', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'my-token')

    const urls = [
      { id: 1, slug: 'abc123', target: 'https://example.com', userId: 1, createdAt: '2026-01-01T00:00:00' },
      { id: 2, slug: 'xyz789', target: 'https://other.com', userId: 1, createdAt: '2026-01-02T00:00:00' },
    ]
    mockFetch.mockResolvedValueOnce(jsonRes(200, urls))

    const result = await getUserUrls()

    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit]
    expect(url).toContain('/urls/mine')
    expect(init.method).toBeUndefined()
    expect((init.headers as Record<string, string>)['Authorization']).toBe('Bearer my-token')
    expect(result).toEqual(urls)
  })

  it('throws with status 401 when not authenticated', async () => {
    mockFetch.mockResolvedValueOnce(jsonRes(401, { message: 'Unauthorized' }))

    await expect(getUserUrls()).rejects.toMatchObject({ status: 401 })
  })
})

describe('deleteUrl', () => {
  it('calls DELETE /urls/:slug with auth header', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'my-token')
    mockFetch.mockResolvedValueOnce(emptyRes(204))

    await deleteUrl('abc123')

    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit]
    expect(url).toContain('/urls/abc123')
    expect(init.method).toBe('DELETE')
    expect((init.headers as Record<string, string>)['Authorization']).toBe('Bearer my-token')
  })

  it('throws with status 403 when trying to delete another user\'s URL', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'my-token')
    mockFetch.mockResolvedValueOnce(jsonRes(403, { message: 'Forbidden' }))

    await expect(deleteUrl('abc123')).rejects.toMatchObject({ status: 403 })
  })

  it('throws with status 404 when the URL does not exist', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'my-token')
    mockFetch.mockResolvedValueOnce(jsonRes(404, { message: 'Not found' }))

    await expect(deleteUrl('nonexistent')).rejects.toMatchObject({ status: 404 })
  })
})

const DASHBOARD_RESULT = {
  totals: { urls: 10, clicks: 142, urlsThisMonth: 3, clicksThisMonth: 38 },
  clicksPerDay: [
    { date: '2026-05-10', clicks: 5 },
    { date: '2026-05-11', clicks: 12 },
  ],
  period: { days: 30, from: '2026-05-10', to: '2026-06-09' },
}

describe('getDashboardData', () => {
  it('calls GET /dashboard?days=30 with auth header', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'my-token')
    mockFetch.mockResolvedValueOnce(jsonRes(200, DASHBOARD_RESULT))

    await getDashboardData(30)

    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit]
    expect(url).toContain('/dashboard?days=30')
    expect(init.method).toBeUndefined()
    expect((init.headers as Record<string, string>)['Authorization']).toBe('Bearer my-token')
  })

  it('calls GET /dashboard?days=7 when days=7', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'my-token')
    mockFetch.mockResolvedValueOnce(jsonRes(200, DASHBOARD_RESULT))

    await getDashboardData(7)

    const [url] = mockFetch.mock.calls[0] as [string]
    expect(url).toContain('/dashboard?days=7')
  })

  it('returns the dashboard data correctly', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'my-token')
    mockFetch.mockResolvedValueOnce(jsonRes(200, DASHBOARD_RESULT))

    const result = await getDashboardData(30)
    expect(result).toEqual(DASHBOARD_RESULT)
  })

  it('throws with status 401 when not authenticated', async () => {
    mockFetch.mockResolvedValueOnce(jsonRes(401, { message: 'Unauthorized' }))

    await expect(getDashboardData(30)).rejects.toMatchObject({ status: 401 })
  })
})
