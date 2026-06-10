export const ACCESS_TOKEN_KEY = 'snap_access_token'
export const REFRESH_TOKEN_KEY = 'snap_refresh_token'
export const USER_KEY = 'snap_user'

export const BASE_URL = (import.meta as { env: { VITE_API_URL?: string } }).env.VITE_API_URL ?? 'http://localhost:3000'

export interface AuthResult {
  token: string
  refreshToken: string
  userId: number
  email: string
  name: string
  createdAt: string
}

let inflightRefresh: Promise<string> | null = null

function clearSession(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

async function doRefresh(): Promise<string> {
  const rt = localStorage.getItem(REFRESH_TOKEN_KEY)
  if (!rt) throw new Error('No refresh token available')

  const res = await fetch(`${BASE_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: rt }),
  })

  if (!res.ok) throw new Error('Token refresh failed')

  const { token } = (await res.json()) as { token: string }
  localStorage.setItem(ACCESS_TOKEN_KEY, token)
  return token
}

function ensureRefresh(): Promise<string> {
  if (!inflightRefresh) {
    inflightRefresh = doRefresh().finally(() => {
      inflightRefresh = null
    })
  }
  return inflightRefresh
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem(ACCESS_TOKEN_KEY)

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string>),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }

  let res = await fetch(`${BASE_URL}${path}`, { ...init, headers })

  // Only intercept 401 on authenticated requests — if no token was sent, the 401
  // is a legitimate "wrong credentials" response and must propagate to the caller.
  if (res.status === 401 && token) {
    try {
      const newToken = await ensureRefresh()

      res = await fetch(`${BASE_URL}${path}`, {
        ...init,
        headers: { ...headers, Authorization: `Bearer ${newToken}` },
      })
    } catch {
      clearSession()
      window.location.href = '/login'
      throw Object.assign(new Error('Session expired'), { status: 401 })
    }
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string }
    const err = new Error(body.message ?? 'Request failed') as Error & { status: number }
    err.status = res.status
    throw err
  }

  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export async function loginUser(email: string, password: string): Promise<AuthResult> {
  return apiFetch<AuthResult>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export async function registerUser(
  email: string,
  password: string,
  name: string,
): Promise<AuthResult> {
  return apiFetch<AuthResult>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, name }),
  })
}

export async function refreshAccessToken(): Promise<string> {
  return ensureRefresh()
}

export interface Url {
  id: number
  slug: string
  target: string
  userId: number
  createdAt: string
}

export async function createUrl(target: string): Promise<Url> {
  return apiFetch<Url>('/urls', {
    method: 'POST',
    body: JSON.stringify({ target }),
  })
}

export async function logoutUser(refreshToken: string): Promise<void> {
  return apiFetch<void>('/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  })
}

export async function getUserUrls(): Promise<Url[]> {
  return apiFetch<Url[]>('/urls/mine')
}

export async function deleteUrl(slug: string): Promise<void> {
  return apiFetch<void>(`/urls/${slug}`, { method: 'DELETE' })
}

export interface DashboardTotals {
  urls: number
  clicks: number
  urlsThisMonth: number
  clicksThisMonth: number
}

export interface ClicksPerDay {
  date: string
  clicks: number
}

export interface DashboardData {
  totals: DashboardTotals
  clicksPerDay: ClicksPerDay[]
  period: { days: number; from: string; to: string }
}

export async function getDashboardData(days: number): Promise<DashboardData> {
  return apiFetch<DashboardData>(`/dashboard?days=${days}`)
}
