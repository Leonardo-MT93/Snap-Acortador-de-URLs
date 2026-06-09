export interface Url {
  id: number
  slug: string
  target: string
  userId: number | null
  createdAt: string
}

export interface User {
  id: number
  email: string
  passwordHash: string
  name: string
  createdAt: string
}

export interface ApiError {
  error: string
  message: string
}

export interface DashboardTotals {
  urls: number
  clicks: number
  urlsThisMonth: number
  clicksThisMonth: number
}

export interface DailyClicks {
  date: string
  clicks: number
}

export interface DashboardData {
  totals: DashboardTotals
  clicksPerDay: DailyClicks[]
  period: { days: number; from: string; to: string }
}
