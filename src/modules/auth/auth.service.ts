import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { insertUser, findByEmail, findById } from './auth.repository.js'
import { createRefreshToken, findRefreshToken, deleteRefreshToken } from './tokens.repository.js'

const SALT_ROUNDS = 10
const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-in-production'

export interface AuthResult {
  token: string
  refreshToken: string
  userId: number
  email: string
  name: string
  createdAt: string
}

function signToken(userId: number, email: string): string {
  return jwt.sign({ userId, email }, JWT_SECRET, { expiresIn: '15m' })
}

export async function register(
  email: string,
  password: string,
  name: string,
): Promise<AuthResult> {
  const normalized = email.toLowerCase().trim()

  const existing = findByEmail(normalized)
  if (existing) {
    throw Object.assign(new Error('Email already registered'), { status: 409 })
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS)
  const user = insertUser(normalized, passwordHash, name)

  return {
    token: signToken(user.id, user.email),
    refreshToken: createRefreshToken(user.id),
    userId: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt,
  }
}

export async function login(email: string, password: string): Promise<AuthResult> {
  const normalized = email.toLowerCase().trim()

  const user = findByEmail(normalized)
  if (!user) {
    throw Object.assign(new Error('Invalid credentials'), { status: 401 })
  }

  const valid = await bcrypt.compare(password, user.passwordHash)
  if (!valid) {
    throw Object.assign(new Error('Invalid credentials'), { status: 401 })
  }

  return {
    token: signToken(user.id, user.email),
    refreshToken: createRefreshToken(user.id),
    userId: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt,
  }
}

export function refreshAccessToken(refreshToken: string): { token: string } {
  const row = findRefreshToken(refreshToken)
  if (!row) {
    throw Object.assign(new Error('Invalid refresh token'), { status: 401 })
  }
  if (new Date(row.expiresAt) < new Date()) {
    deleteRefreshToken(refreshToken)
    throw Object.assign(new Error('Refresh token expired'), { status: 401 })
  }

  const user = findById(row.userId)
  if (!user) {
    throw Object.assign(new Error('Invalid refresh token'), { status: 401 })
  }

  return { token: signToken(user.id, user.email) }
}

export function logoutUser(refreshToken: string): void {
  deleteRefreshToken(refreshToken)
}
