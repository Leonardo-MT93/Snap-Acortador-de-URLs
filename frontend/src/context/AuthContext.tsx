import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  loginUser,
  registerUser,
  logoutUser,
  refreshAccessToken,
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  USER_KEY,
} from '../api/client'

interface User {
  userId: number
  email: string
  name: string
  createdAt: string
}

interface AuthContextValue {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login(email: string, password: string): Promise<void>
  register(email: string, password: string, name: string): Promise<void>
  logout(): Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function readUser(): User | null {
  const stored = localStorage.getItem(USER_KEY)
  if (!stored) return null
  try {
    return JSON.parse(stored) as User
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const rt = localStorage.getItem(REFRESH_TOKEN_KEY)
    if (!rt) {
      setIsLoading(false)
      return
    }

    refreshAccessToken()
      .then(() => {
        setUser(readUser())
      })
      .catch(() => {
        localStorage.removeItem(ACCESS_TOKEN_KEY)
        localStorage.removeItem(REFRESH_TOKEN_KEY)
        localStorage.removeItem(USER_KEY)
      })
      .finally(() => setIsLoading(false))
  }, [])

  async function login(email: string, password: string): Promise<void> {
    const result = await loginUser(email, password)
    localStorage.setItem(ACCESS_TOKEN_KEY, result.token)
    localStorage.setItem(REFRESH_TOKEN_KEY, result.refreshToken)
    const userData: User = {
      userId: result.userId,
      email: result.email,
      name: result.name,
      createdAt: result.createdAt,
    }
    localStorage.setItem(USER_KEY, JSON.stringify(userData))
    setUser(userData)
  }

  async function register(email: string, password: string, name: string): Promise<void> {
    const result = await registerUser(email, password, name)
    localStorage.setItem(ACCESS_TOKEN_KEY, result.token)
    localStorage.setItem(REFRESH_TOKEN_KEY, result.refreshToken)
    const userData: User = {
      userId: result.userId,
      email: result.email,
      name: result.name,
      createdAt: result.createdAt,
    }
    localStorage.setItem(USER_KEY, JSON.stringify(userData))
    setUser(userData)
  }

  async function logout(): Promise<void> {
    const rt = localStorage.getItem(REFRESH_TOKEN_KEY)
    if (rt) {
      await logoutUser(rt).catch(() => {})
    }
    localStorage.removeItem(ACCESS_TOKEN_KEY)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated: user !== null, isLoading, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
