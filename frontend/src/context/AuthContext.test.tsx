import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { AuthProvider, useAuth } from './AuthContext'
import * as client from '../api/client'
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, USER_KEY } from '../api/client'

vi.mock('../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof client>()
  return {
    ...actual,
    loginUser: vi.fn(),
    registerUser: vi.fn(),
    logoutUser: vi.fn(),
    refreshAccessToken: vi.fn(),
  }
})

const mockLoginUser = vi.mocked(client.loginUser)
const mockRegisterUser = vi.mocked(client.registerUser)
const mockLogoutUser = vi.mocked(client.logoutUser)
const mockRefreshAccessToken = vi.mocked(client.refreshAccessToken)

const STORED_USER = {
  userId: 1,
  email: 'alice@example.com',
  name: 'Alice',
  createdAt: '2026-01-01T00:00:00',
}

const AUTH_RESULT: client.AuthResult = {
  token: 'access-token',
  refreshToken: 'refresh-token',
  ...STORED_USER,
}

function wrapper({ children }: { children: React.ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>
}

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
})

afterEach(() => {
  localStorage.clear()
})

describe('initial loading state', () => {
  it('transitions from isLoading true to false after silent refresh', async () => {
    localStorage.setItem(REFRESH_TOKEN_KEY, 'valid-rt')
    localStorage.setItem(USER_KEY, JSON.stringify(STORED_USER))

    // Deferred promise — won't settle until we call resolve, so act() won't flush it
    let resolveRefresh!: (v: string) => void
    mockRefreshAccessToken.mockReturnValue(
      new Promise<string>((r) => { resolveRefresh = r }),
    )

    const { result } = renderHook(() => useAuth(), { wrapper })

    expect(result.current.isLoading).toBe(true)

    await act(async () => { resolveRefresh('new-token') })

    expect(result.current.isLoading).toBe(false)
  })

  it('sets isLoading false after mount when no refresh token exists', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.user).toBeNull()
    expect(result.current.isAuthenticated).toBe(false)
    expect(mockRefreshAccessToken).not.toHaveBeenCalled()
  })

  it('silently refreshes and restores user when refresh token exists', async () => {
    localStorage.setItem(REFRESH_TOKEN_KEY, 'valid-rt')
    localStorage.setItem(USER_KEY, JSON.stringify(STORED_USER))
    mockRefreshAccessToken.mockResolvedValue('new-access-token')

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.user).toEqual(STORED_USER)
    expect(result.current.isAuthenticated).toBe(true)
    expect(mockRefreshAccessToken).toHaveBeenCalledOnce()
  })

  it('clears storage and shows login when silent refresh fails', async () => {
    localStorage.setItem(REFRESH_TOKEN_KEY, 'expired-rt')
    localStorage.setItem(ACCESS_TOKEN_KEY, 'expired-token')
    localStorage.setItem(USER_KEY, JSON.stringify(STORED_USER))
    mockRefreshAccessToken.mockRejectedValue(new Error('Token expired'))

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.user).toBeNull()
    expect(result.current.isAuthenticated).toBe(false)
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull()
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull()
    expect(localStorage.getItem(USER_KEY)).toBeNull()
  })
})

describe('login', () => {
  it('stores tokens, sets user, and marks as authenticated', async () => {
    mockRefreshAccessToken.mockRejectedValue(new Error())
    mockLoginUser.mockResolvedValue(AUTH_RESULT)

    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    await act(async () => {
      await result.current.login('alice@example.com', 'password123')
    })

    expect(result.current.user).toEqual(STORED_USER)
    expect(result.current.isAuthenticated).toBe(true)
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBe('access-token')
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-token')
    expect(JSON.parse(localStorage.getItem(USER_KEY)!)).toEqual(STORED_USER)
  })

  it('throws when login fails', async () => {
    mockRefreshAccessToken.mockRejectedValue(new Error())
    mockLoginUser.mockRejectedValue(Object.assign(new Error('Invalid credentials'), { status: 401 }))

    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    await expect(
      act(async () => {
        await result.current.login('bad@example.com', 'wrong')
      }),
    ).rejects.toMatchObject({ status: 401 })

    expect(result.current.user).toBeNull()
  })
})

describe('register', () => {
  it('stores tokens and sets user after successful registration', async () => {
    mockRefreshAccessToken.mockRejectedValue(new Error())
    mockRegisterUser.mockResolvedValue(AUTH_RESULT)

    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    await act(async () => {
      await result.current.register('alice@example.com', 'password123', 'Alice')
    })

    expect(result.current.user).toEqual(STORED_USER)
    expect(result.current.isAuthenticated).toBe(true)
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBe('access-token')
  })

  it('throws when registration fails with 409', async () => {
    mockRefreshAccessToken.mockRejectedValue(new Error())
    mockRegisterUser.mockRejectedValue(
      Object.assign(new Error('Email already registered'), { status: 409 }),
    )

    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    await expect(
      act(async () => {
        await result.current.register('dup@example.com', 'password123', 'Alice')
      }),
    ).rejects.toMatchObject({ status: 409 })
  })
})

describe('logout', () => {
  it('calls logoutUser, clears storage, and sets user to null', async () => {
    localStorage.setItem(REFRESH_TOKEN_KEY, 'valid-rt')
    localStorage.setItem(USER_KEY, JSON.stringify(STORED_USER))
    mockRefreshAccessToken.mockResolvedValue('new-token')
    mockLogoutUser.mockResolvedValue(undefined)

    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    await act(async () => {
      await result.current.logout()
    })

    expect(mockLogoutUser).toHaveBeenCalledWith('valid-rt')
    expect(result.current.user).toBeNull()
    expect(result.current.isAuthenticated).toBe(false)
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull()
    expect(localStorage.getItem(USER_KEY)).toBeNull()
  })

  it('still clears local storage even if logoutUser call fails', async () => {
    localStorage.setItem(REFRESH_TOKEN_KEY, 'valid-rt')
    localStorage.setItem(USER_KEY, JSON.stringify(STORED_USER))
    mockRefreshAccessToken.mockResolvedValue('new-token')
    mockLogoutUser.mockRejectedValue(new Error('Network error'))

    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    await act(async () => {
      await result.current.logout()
    })

    expect(result.current.user).toBeNull()
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull()
  })
})
