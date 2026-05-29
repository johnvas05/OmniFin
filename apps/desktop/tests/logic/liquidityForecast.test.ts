import { describe, it, expect } from 'vitest'
import { buildForecastPoints, calcNetWorth } from '../../src/main/services/liquidityCalc'

// Use a fixed mid-month local date so setDate arithmetic stays within month
const REF = new Date(2024, 0, 15) // Jan 15 2024, local midnight

const DAY_MS = 86_400_000

/** Returns the rounded-day difference between two dates (DST-tolerant). */
function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / DAY_MS)
}

// ── buildForecastPoints ───────────────────────────────────────────────────────

describe('buildForecastPoints — point count', () => {
  it('1w produces 8 points (index 0 through 7)', () => {
    expect(buildForecastPoints(0, 0, '1w', REF)).toHaveLength(8)
  })

  it('1m produces 31 points (index 0 through 30)', () => {
    expect(buildForecastPoints(0, 0, '1m', REF)).toHaveLength(31)
  })

  it('1y produces 13 points (index 0 through 12)', () => {
    expect(buildForecastPoints(0, 0, '1y', REF)).toHaveLength(13)
  })
})

describe('buildForecastPoints — date spacing', () => {
  it('1w: first date equals reference date', () => {
    const pts = buildForecastPoints(1000, 0, '1w', REF)
    expect(pts[0].date.getTime()).toBe(REF.getTime())
  })

  it('1m: first date equals reference date', () => {
    const pts = buildForecastPoints(1000, 0, '1m', REF)
    expect(pts[0].date.getTime()).toBe(REF.getTime())
  })

  it('1w: consecutive dates are 1 day apart', () => {
    const pts = buildForecastPoints(0, 0, '1w', REF)
    for (let i = 1; i < pts.length; i++) {
      expect(daysBetween(pts[i - 1].date, pts[i].date)).toBe(1)
    }
  })

  it('1m: consecutive dates are 1 day apart', () => {
    const pts = buildForecastPoints(0, 0, '1m', REF)
    for (let i = 1; i < pts.length; i++) {
      expect(daysBetween(pts[i - 1].date, pts[i].date)).toBe(1)
    }
  })

  it('1y: consecutive dates are 30 days apart', () => {
    const pts = buildForecastPoints(0, 0, '1y', REF)
    for (let i = 1; i < pts.length; i++) {
      expect(daysBetween(pts[i - 1].date, pts[i].date)).toBe(30)
    }
  })

  it('1w: last date is 7 days after reference', () => {
    const pts = buildForecastPoints(0, 0, '1w', REF)
    expect(daysBetween(REF, pts[pts.length - 1].date)).toBe(7)
  })

  it('1m: last date is 30 days after reference', () => {
    const pts = buildForecastPoints(0, 0, '1m', REF)
    expect(daysBetween(REF, pts[pts.length - 1].date)).toBe(30)
  })

  it('1y: last date is 360 days after reference (12 × 30)', () => {
    const pts = buildForecastPoints(0, 0, '1y', REF)
    expect(daysBetween(REF, pts[pts.length - 1].date)).toBe(360)
  })

  it('dates are strictly increasing for all periods', () => {
    for (const period of ['1w', '1m', '1y'] as const) {
      const pts = buildForecastPoints(0, 1, period, REF)
      for (let i = 1; i < pts.length; i++) {
        expect(pts[i].date.getTime()).toBeGreaterThan(pts[i - 1].date.getTime())
      }
    }
  })
})

describe('buildForecastPoints — balance arithmetic', () => {
  it('first balance equals starting balance', () => {
    const pts = buildForecastPoints(1234.56, 100, '1w', REF)
    expect(pts[0].balance).toBe(1234.56)
  })

  it('zero daily flow: all balances equal starting balance', () => {
    const pts = buildForecastPoints(500, 0, '1w', REF)
    pts.forEach((p) => expect(p.balance).toBe(500))
  })

  it('zero starting balance with zero flow: all zeroes', () => {
    const pts = buildForecastPoints(0, 0, '1m', REF)
    pts.forEach((p) => expect(p.balance).toBe(0))
  })

  it('positive daily flow: balances increase monotonically', () => {
    const pts = buildForecastPoints(0, 10, '1m', REF)
    for (let i = 1; i < pts.length; i++) {
      expect(pts[i].balance).toBeGreaterThan(pts[i - 1].balance)
    }
  })

  it('negative daily flow: balances decrease monotonically', () => {
    const pts = buildForecastPoints(1000, -5, '1w', REF)
    for (let i = 1; i < pts.length; i++) {
      expect(pts[i].balance).toBeLessThan(pts[i - 1].balance)
    }
  })

  it('1w: last balance = start + 7 * avgDailyFlow (stepDays=1)', () => {
    const pts = buildForecastPoints(100, 10, '1w', REF)
    expect(pts[pts.length - 1].balance).toBe(170)
  })

  it('1m: last balance = start + 30 * avgDailyFlow (stepDays=1)', () => {
    const pts = buildForecastPoints(0, 2, '1m', REF)
    expect(pts[pts.length - 1].balance).toBe(60)
  })

  it('1y: each step adds avgDailyFlow * 30', () => {
    const pts = buildForecastPoints(0, 1, '1y', REF)
    for (let i = 1; i < pts.length; i++) {
      expect(pts[i].balance - pts[i - 1].balance).toBeCloseTo(30, 8)
    }
  })

  it('1y: last balance = start + 12 * avgDailyFlow * 30', () => {
    const pts = buildForecastPoints(0, 5, '1y', REF)
    // 12 * 5 * 30 = 1800
    expect(pts[pts.length - 1].balance).toBe(1800)
  })

  it('negative starting balance (overdraft) works', () => {
    const pts = buildForecastPoints(-500, 20, '1w', REF)
    expect(pts[0].balance).toBe(-500)
    // last = -500 + 7 * 20 = -360
    expect(pts[pts.length - 1].balance).toBe(-360)
  })

  it('all balances are rounded to nearest cent', () => {
    const pts = buildForecastPoints(0, 1 / 3, '1w', REF)
    pts.forEach((p) => {
      expect(p.balance).toBe(Math.round(p.balance * 100) / 100)
    })
  })

  it('large daily flow stays finite', () => {
    const pts = buildForecastPoints(0, 1_000_000, '1y', REF)
    pts.forEach((p) => expect(Number.isFinite(p.balance)).toBe(true))
  })
})

// ── calcNetWorth ──────────────────────────────────────────────────────────────

describe('calcNetWorth', () => {
  it('returns 0 when all inputs are 0', () => {
    expect(calcNetWorth(0, 0, 0)).toBe(0)
  })

  it('sums three positive values', () => {
    expect(calcNetWorth(1000, 2000, 500)).toBe(3500)
  })

  it('handles negative bank balance (overdraft)', () => {
    expect(calcNetWorth(-200, 5000, 300)).toBe(5100)
  })

  it('handles all-liquid (no invest, no assets)', () => {
    expect(calcNetWorth(8000, 0, 0)).toBe(8000)
  })

  it('handles all-invest (no bank, no assets)', () => {
    expect(calcNetWorth(0, 12000, 0)).toBe(12000)
  })

  it('decimal amounts sum correctly', () => {
    expect(calcNetWorth(1000.50, 2000.25, 500.25)).toBeCloseTo(3501, 5)
  })

  it('very large net worth stays finite', () => {
    expect(Number.isFinite(calcNetWorth(1e12, 1e12, 1e12))).toBe(true)
  })
})
