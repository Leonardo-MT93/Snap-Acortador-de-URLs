import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { insertUser, findByEmail } from './auth.repository.js'

const SALT_ROUNDS = 10
const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-in-production'

export interface AuthResult {
  token: string
  userId: number
  email: string
  name: string
  createdAt: string
}

function signToken(userId: number, email: string): string {
  return jwt.sign({ userId, email }, JWT_SECRET, { expiresIn: '24h' })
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

  return { token: signToken(user.id, user.email), userId: user.id, email: user.email, name: user.name, createdAt: user.createdAt }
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

  return { token: signToken(user.id, user.email), userId: user.id, email: user.email, name: user.name, createdAt: user.createdAt }
}
