import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../src/modules/dashboard/dashboard.repository.js', () => ({
  getTotals: vi.fn(),
  getClicksPerDay: vi.fn(),
}))

import { getDashboard } from '../src/modules/dashboard/dashboard.service.js'
import * as repo from '../src/modules/dashboard/dashboard.repository.js'

const ZERO_TOTALS = { urls: 0, clicks: 0, urlsThisMonth: 0, clicksThisMonth: 0 }

beforeEach(() => vi.clearAllMocks())

describe('getDashboard — usuario sin URLs', () => {
  it('devuelve todos los totales en cero', () => {
    vi.mocked(repo.getTotals).mockReturnValue(ZERO_TOTALS)
    vi.mocked(repo.getClicksPerDay).mockReturnValue([])

    const data = getDashboard(1, 30)

    expect(data.totals).toEqual(ZERO_TOTALS)
  })

  it('devuelve una serie temporal completa con clicks = 0 en cada día', () => {
    vi.mocked(repo.getTotals).mockReturnValue(ZERO_TOTALS)
    vi.mocked(repo.getClicksPerDay).mockReturnValue([])

    const data = getDashboard(1, 30)

    expect(data.clicksPerDay).toHaveLength(31) // days + 1
    expect(data.clicksPerDay.every(d => d.clicks === 0)).toBe(true)
  })

  it('incluye el período correcto en la respuesta', () => {
    vi.mocked(repo.getTotals).mockReturnValue(ZERO_TOTALS)
    vi.mocked(repo.getClicksPerDay).mockReturnValue([])

    const data = getDashboard(1, 7)

    expect(data.period.days).toBe(7)
    expect(data.period.from).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(data.period.to).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(data.clicksPerDay).toHaveLength(8) // days + 1
  })
})

describe('getDashboard — usuario con URLs y clicks', () => {
  it('devuelve los totales correctos del repositorio', () => {
    const totals = { urls: 5, clicks: 120, urlsThisMonth: 2, clicksThisMonth: 30 }
    vi.mocked(repo.getTotals).mockReturnValue(totals)
    vi.mocked(repo.getClicksPerDay).mockReturnValue([])

    const data = getDashboard(1, 30)

    expect(data.totals).toEqual(totals)
  })

  it('incluye los clicks del día dentro de la serie temporal', () => {
    vi.mocked(repo.getTotals).mockReturnValue(ZERO_TOTALS)

    // 3 días atrás, garantizado dentro del rango days=7
    const threeDaysAgo = new Date()
    threeDaysAgo.setUTCDate(threeDaysAgo.getUTCDate() - 3)
    const dateStr = threeDaysAgo.toISOString().slice(0, 10)

    vi.mocked(repo.getClicksPerDay).mockReturnValue([{ date: dateStr, clicks: 8 }])

    const data = getDashboard(1, 7)

    const day = data.clicksPerDay.find(d => d.date === dateStr)
    expect(day).toBeDefined()
    expect(day!.clicks).toBe(8)
  })

  it('rellena con ceros los días sin clicks', () => {
    vi.mocked(repo.getTotals).mockReturnValue(ZERO_TOTALS)

    const threeDaysAgo = new Date()
    threeDaysAgo.setUTCDate(threeDaysAgo.getUTCDate() - 3)
    const dateStr = threeDaysAgo.toISOString().slice(0, 10)

    vi.mocked(repo.getClicksPerDay).mockReturnValue([{ date: dateStr, clicks: 8 }])

    const data = getDashboard(1, 7)

    const zeroDays = data.clicksPerDay.filter(d => d.date !== dateStr)
    expect(zeroDays.every(d => d.clicks === 0)).toBe(true)
    expect(zeroDays.length).toBe(7) // 8 total - 1 con clicks
  })

  it('la serie temporal cubre exactamente days + 1 entradas', () => {
    vi.mocked(repo.getTotals).mockReturnValue(ZERO_TOTALS)
    vi.mocked(repo.getClicksPerDay).mockReturnValue([])

    expect(getDashboard(1, 1).clicksPerDay).toHaveLength(2)
    expect(getDashboard(1, 14).clicksPerDay).toHaveLength(15)
    expect(getDashboard(1, 90).clicksPerDay).toHaveLength(91)
  })

  it('clampea days fuera de rango en vez de fallar', () => {
    vi.mocked(repo.getTotals).mockReturnValue(ZERO_TOTALS)
    vi.mocked(repo.getClicksPerDay).mockReturnValue([])

    expect(getDashboard(1, 0).period.days).toBe(1)
    expect(getDashboard(1, 999).period.days).toBe(90)
  })
})
