import { getTotals, getClicksPerDay } from './dashboard.repository.js'
import type { DailyClicks, DashboardData } from '../../shared/types/index.js'

function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function fillGaps(
  rows: Array<{ date: string; clicks: number }>,
  from: string,
  to: string,
): DailyClicks[] {
  const map = new Map(rows.map(r => [r.date, r.clicks]))
  const result: DailyClicks[] = []
  const current = new Date(from + 'T00:00:00Z')
  const end = new Date(to + 'T00:00:00Z')
  while (current <= end) {
    const date = toDateString(current)
    result.push({ date, clicks: map.get(date) ?? 0 })
    current.setUTCDate(current.getUTCDate() + 1)
  }
  return result
}

export function getDashboard(userId: number, days: number): DashboardData {
  const validDays = Math.min(Math.max(Math.floor(days), 1), 90)

  const to = toDateString(new Date())
  const fromDate = new Date()
  fromDate.setUTCDate(fromDate.getUTCDate() - validDays)
  const from = toDateString(fromDate)

  const totals = getTotals(userId)
  const rawClicks = getClicksPerDay(userId, validDays)
  const clicksPerDay = fillGaps(rawClicks, from, to)

  return { totals, clicksPerDay, period: { days: validDays, from, to } }
}
