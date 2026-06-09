import { randomBytes } from 'node:crypto'
import { getDb } from '../../shared/db/database.js'

const REFRESH_TOKEN_DAYS = 7

interface RefreshTokenRow {
  userId: number
  expiresAt: string
}

export function createRefreshToken(userId: number): string {
  const token = randomBytes(32).toString('base64url')
  const expires = new Date()
  expires.setDate(expires.getDate() + REFRESH_TOKEN_DAYS)

  getDb()
    .prepare('INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)')
    .run(userId, token, expires.toISOString())

  return token
}

export function findRefreshToken(token: string): RefreshTokenRow | undefined {
  return getDb()
    .prepare('SELECT user_id AS userId, expires_at AS expiresAt FROM refresh_tokens WHERE token = ?')
    .get(token) as RefreshTokenRow | undefined
}

export function deleteRefreshToken(token: string): void {
  getDb().prepare('DELETE FROM refresh_tokens WHERE token = ?').run(token)
}
