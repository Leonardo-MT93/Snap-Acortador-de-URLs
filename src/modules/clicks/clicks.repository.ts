import { getDb } from '../../shared/db/database.js'

export function recordClick(urlId: number): void {
  getDb().prepare('INSERT INTO clicks (url_id) VALUES (?)').run(urlId)
}
