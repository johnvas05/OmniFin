import { describe, it, expect } from 'vitest'
import {
  calcProgress,
  calcMonthlyAmount,
  monthsBetween,
  applyReservation,
  isThresholdBreached,
  periodStart,
} from '../../src/main/services/goalCalc'

// ── calcProgress ──────────────────────────────────────────────────────────────

describe('calcProgress', () => {
  it('returns 0 when nothing is reserved', () => {
    expect(calcProgress(0, 1000)).toBe(0)
  })

  it('returns 50 at halfway', () => {
    expect(calcProgress(500, 1000)).toBe(50)
  })

  it('returns 100 when fully funded', () => {
    expect(calcProgress(1000, 1000)).toBe(100)
  })

  it('rounds fractional percentages', () => {
    // 1 / 3 = 33.33… → 33
    expect(calcProgress(1, 3)).toBe(33)
    // 2 / 3 = 66.66… → 67
    expect(calcProgress(2, 3)).toBe(67)
  })

  it('returns 0 when total is 0 (guard)', () => {
    expect(calcProgress(0, 0)).toBe(0)
    expect(calcProgress(100, 0)).toBe(0)
  })

  it('can exceed 100 when over-funded', () => {
    expect(calcProgress(1200, 1000)).toBe(120)
  })
})

// ── calcMonthlyAmount ─────────────────────────────────────────────────────────

describe('calcMonthlyAmount', () => {
  it('divides total by months', () => {
    expect(calcMonthlyAmount(1200, 12)).toBe(100)
  })

  it('rounds to nearest cent', () => {
    // 1000 / 3 = 333.333… → 333.33
    expect(calcMonthlyAmount(1000, 3)).toBe(333.33)
  })

  it('clamps months=0 to 1 (full amount in one month)', () => {
    expect(calcMonthlyAmount(500, 0)).toBe(500)
  })

  it('clamps negative months to 1', () => {
    expect(calcMonthlyAmount(300, -5)).toBe(300)
  })

  it('single month returns the full amount', () => {
    expect(calcMonthlyAmount(250.75, 1)).toBe(250.75)
  })

  it('handles zero total', () => {
    expect(calcMonthlyAmount(0, 12)).toBe(0)
  })

  it('large amounts with many months stay precise', () => {
    expect(calcMonthlyAmount(100000, 24)).toBe(4166.67)
  })
})

// ── monthsBetween ─────────────────────────────────────────────────────────────

describe('monthsBetween', () => {
  it('same month returns 1 (minimum)', () => {
    const d = new Date(2024, 5, 1)
    expect(monthsBetween(d, d)).toBe(1)
  })

  it('exactly one month apart', () => {
    expect(monthsBetween(new Date(2024, 0, 1), new Date(2024, 1, 1))).toBe(1)
  })

  it('twelve months across one year', () => {
    expect(monthsBetween(new Date(2024, 0, 1), new Date(2025, 0, 1))).toBe(12)
  })

  it('spans multiple years correctly', () => {
    expect(monthsBetween(new Date(2024, 0, 1), new Date(2026, 0, 1))).toBe(24)
  })

  it('partial month is counted (day of month ignored — only year+month used)', () => {
    // Jan 15 → Mar 3: 2 months difference
    expect(monthsBetween(new Date(2024, 0, 15), new Date(2024, 2, 3))).toBe(2)
  })

  it('clamps to 1 when end is before start', () => {
    expect(monthsBetween(new Date(2024, 6, 1), new Date(2024, 0, 1))).toBe(1)
  })

  it('6-month span', () => {
    expect(monthsBetween(new Date(2024, 3, 1), new Date(2024, 9, 1))).toBe(6)
  })
})

// ── applyReservation ──────────────────────────────────────────────────────────

describe('applyReservation', () => {
  it('normal addition updates reserved and progress', () => {
    const result = applyReservation(0, 500, 1000)
    expect(result.newReserved).toBe(500)
    expect(result.newProgress).toBe(50)
  })

  it('caps reserved at maxAmount', () => {
    const result = applyReservation(900, 200, 1000)
    expect(result.newReserved).toBe(1000)
    expect(result.newProgress).toBe(100)
  })

  it('adding zero leaves values unchanged', () => {
    const result = applyReservation(300, 0, 1000)
    expect(result.newReserved).toBe(300)
    expect(result.newProgress).toBe(30)
  })

  it('already at max stays at max', () => {
    const result = applyReservation(1000, 500, 1000)
    expect(result.newReserved).toBe(1000)
    expect(result.newProgress).toBe(100)
  })

  it('exact fill to target', () => {
    const result = applyReservation(750, 250, 1000)
    expect(result.newReserved).toBe(1000)
    expect(result.newProgress).toBe(100)
  })

  it('progress rounds to nearest integer', () => {
    // 1/3 ≈ 33%
    const result = applyReservation(0, 1, 3)
    expect(result.newProgress).toBe(33)
  })
})

// ── isThresholdBreached ───────────────────────────────────────────────────────

describe('isThresholdBreached', () => {
  it('returns false when spending is well below limit', () => {
    expect(isThresholdBreached(10, 100, 80)).toBe(false)
  })

  it('returns false just below threshold (79.9%)', () => {
    expect(isThresholdBreached(79.9, 100, 80)).toBe(false)
  })

  it('returns true at exactly the threshold (80%)', () => {
    expect(isThresholdBreached(80, 100, 80)).toBe(true)
  })

  it('returns true above threshold', () => {
    expect(isThresholdBreached(95, 100, 80)).toBe(true)
  })

  it('returns true when spending exceeds limit (>100%)', () => {
    expect(isThresholdBreached(110, 100, 80)).toBe(true)
  })

  it('threshold of 100 only fires when fully spent', () => {
    expect(isThresholdBreached(99, 100, 100)).toBe(false)
    expect(isThresholdBreached(100, 100, 100)).toBe(true)
  })

  it('threshold of 0 always fires when spending > 0', () => {
    expect(isThresholdBreached(0.01, 100, 0)).toBe(true)
  })

  it('returns false when limit is 0 (guard against division by zero)', () => {
    expect(isThresholdBreached(100, 0, 80)).toBe(false)
  })

  it('returns false when spending is 0', () => {
    expect(isThresholdBreached(0, 100, 80)).toBe(false)
  })
})

// ── periodStart ───────────────────────────────────────────────────────────────

describe('periodStart', () => {
  it('daily: returns midnight of the same day', () => {
    const ref = new Date(2024, 5, 15, 14, 30, 0)   // Jun 15 14:30
    const result = periodStart('daily', ref)
    expect(result.getFullYear()).toBe(2024)
    expect(result.getMonth()).toBe(5)
    expect(result.getDate()).toBe(15)
    expect(result.getHours()).toBe(0)
    expect(result.getMinutes()).toBe(0)
    expect(result.getSeconds()).toBe(0)
  })

  it('monthly: returns the 1st of the month at midnight', () => {
    const ref = new Date(2024, 5, 15, 10, 0, 0)
    const result = periodStart('monthly', ref)
    expect(result.getDate()).toBe(1)
    expect(result.getMonth()).toBe(5)
    expect(result.getFullYear()).toBe(2024)
    expect(result.getHours()).toBe(0)
  })

  it('yearly: returns Jan 1 of the same year at midnight', () => {
    const ref = new Date(2024, 5, 15)
    const result = periodStart('yearly', ref)
    expect(result.getMonth()).toBe(0)
    expect(result.getDate()).toBe(1)
    expect(result.getFullYear()).toBe(2024)
    expect(result.getHours()).toBe(0)
  })

  it('weekly on Monday: returns same day', () => {
    // 2024-01-08 is a Monday
    const ref = new Date(2024, 0, 8, 12, 0, 0)
    const result = periodStart('weekly', ref)
    expect(result.getDate()).toBe(8)
    expect(result.getDay()).toBe(1)   // Monday
  })

  it('weekly on Wednesday: returns the Monday of that week', () => {
    // 2024-01-10 is a Wednesday
    const ref = new Date(2024, 0, 10, 12, 0, 0)
    const result = periodStart('weekly', ref)
    expect(result.getDate()).toBe(8)  // back to Monday Jan 8
    expect(result.getDay()).toBe(1)
  })

  it('weekly on Sunday: returns the Monday of the same week', () => {
    // 2024-01-14 is a Sunday
    const ref = new Date(2024, 0, 14, 12, 0, 0)
    const result = periodStart('weekly', ref)
    expect(result.getDate()).toBe(8)  // Monday Jan 8
    expect(result.getDay()).toBe(1)
  })

  it('weekly result is always at midnight', () => {
    const ref = new Date(2024, 0, 10, 23, 59, 59)
    const result = periodStart('weekly', ref)
    expect(result.getHours()).toBe(0)
    expect(result.getMinutes()).toBe(0)
    expect(result.getSeconds()).toBe(0)
  })

  it('does not mutate the reference date', () => {
    const ref = new Date(2024, 5, 15, 12, 0, 0)
    const before = ref.getTime()
    periodStart('monthly', ref)
    expect(ref.getTime()).toBe(before)
  })
})
