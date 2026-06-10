import { getDb } from '../../shared/db/database.js'
import type { Url } from '../../shared/types/index.js'

const SELECT = 'SELECT id, slug, target, user_id AS userId, created_at AS createdAt FROM urls'

export function insertUrl(slug: string, target: string, userId: number): Url {
  const db = getDb()
  const { lastInsertRowid } = db
    .prepare('INSERT INTO urls (slug, target, user_id) VALUES (?, ?, ?)')
    .run(slug, target, userId)
  return db.prepare(`${SELECT} WHERE id = ?`).get(lastInsertRowid) as Url
}

export function findBySlug(slug: string): Url | undefined {
  return getDb().prepare(`${SELECT} WHERE slug = ?`).get(slug) as Url | undefined
}

export function listUrls(): Url[] {
  return getDb().prepare(`${SELECT} ORDER BY id DESC`).all() as Url[]
}

export function listUrlsByUser(userId: number): Url[] {
  return getDb().prepare(`${SELECT} WHERE user_id = ? ORDER BY id DESC`).all(userId) as Url[]
}

export function deleteUrl(id: number): void {
  const db = getDb()
  db.prepare('DELETE FROM clicks WHERE url_id = ?').run(id)
  db.prepare('DELETE FROM urls WHERE id = ?').run(id)
}
