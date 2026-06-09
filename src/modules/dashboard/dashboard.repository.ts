import { getDb } from '../../shared/db/database.js'
import type { DashboardTotals } from '../../shared/types/index.js'

export function getTotals(userId: number): DashboardTotals {
  const db = getDb()

  const totalUrls = (db
    .prepare('SELECT COUNT(*) AS value FROM urls WHERE user_id = ?')
    .get(userId) as { value: number }).value

  const totalClicks = (db
    .prepare(`
      SELECT COUNT(c.id) AS value
      FROM clicks c JOIN urls u ON c.url_id = u.id
      WHERE u.user_id = ?
    `)
    .get(userId) as { value: number }).value

  const urlsThisMonth = (db
    .prepare(`
      SELECT COUNT(*) AS value FROM urls
      WHERE user_id = ? AND created_at >= date('now', 'start of month')
    `)
    .get(userId) as { value: number }).value

  const clicksThisMonth = (db
    .prepare(`
      SELECT COUNT(c.id) AS value
      FROM clicks c JOIN urls u ON c.url_id = u.id
      WHERE u.user_id = ? AND c.clicked_at >= date('now', 'start of month')
    `)
    .get(userId) as { value: number }).value

  return { urls: totalUrls, clicks: totalClicks, urlsThisMonth, clicksThisMonth }
}

export function getClicksPerDay(
  userId: number,
  days: number,
): Array<{ date: string; clicks: number }> {
  return getDb()
    .prepare(`
      SELECT DATE(c.clicked_at) AS date, COUNT(*) AS clicks
      FROM clicks c
      JOIN urls u ON c.url_id = u.id
      WHERE u.user_id = ?
        AND c.clicked_at >= date('now', '-' || ? || ' days')
      GROUP BY DATE(c.clicked_at)
      ORDER BY date ASC
    `)
    .all(userId, days) as Array<{ date: string; clicks: number }>
}
