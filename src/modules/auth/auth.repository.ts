import { getDb } from '../../shared/db/database.js'
import type { User } from '../../shared/types/index.js'

const SELECT = `
  SELECT id, email, password_hash AS passwordHash, name, created_at AS createdAt
  FROM users`

export function insertUser(email: string, passwordHash: string, name: string): User {
  const db = getDb()
  const { lastInsertRowid } = db
    .prepare('INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)')
    .run(email, passwordHash, name)
  return db.prepare(`${SELECT} WHERE id = ?`).get(lastInsertRowid) as User
}

export function findByEmail(email: string): User | undefined {
  return getDb().prepare(`${SELECT} WHERE email = ?`).get(email) as User | undefined
}

export function findById(id: number): User | undefined {
  return getDb().prepare(`${SELECT} WHERE id = ?`).get(id) as User | undefined
}
