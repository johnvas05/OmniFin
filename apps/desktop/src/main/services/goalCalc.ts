/** Rounded integer percentage (0–100+). */
export function calcProgress(reserved: number, total: number): number {
  if (total <= 0) return 0
  return Math.round((reserved / total) * 100)
}

/** Monthly savings required, rounded to cents (minimum 1 month). */
export function calcMonthlyAmount(total: number, months: number): number {
  const safeMo = Math.max(1, months)
  return Math.round((total / safeMo) * 100) / 100
}

/**
 * Calendar months between start and end dates (year × 12 + month diff).
 * Clamped to a minimum of 1.
 */
export function monthsBetween(start: Date, end: Date): number {
  return Math.max(
    1,
    (end.getFullYear() - start.getFullYear()) * 12 +
      (end.getMonth() - start.getMonth()),
  )
}

/**
 * New reserved amount after adding `addAmount`, capped at `maxAmount`.
 * Returns the new reserved value and progress percentage.
 */
export function applyReservation(
  currentReserved: number,
  addAmount: number,
  maxAmount: number,
): { newReserved: number; newProgress: number } {
  const newReserved = Math.min(currentReserved + addAmount, maxAmount)
  const newProgress = calcProgress(newReserved, maxAmount)
  return { newReserved, newProgress }
}

/**
 * True when spending has reached or exceeded the notification threshold.
 * threshold is expressed as a percentage (0–100).
 */
export function isThresholdBreached(
  spending: number,
  limit: number,
  threshold: number,
): boolean {
  if (limit <= 0) return false
  return (spending / limit) * 100 >= threshold
}

/**
 * Start of the current period, truncated to midnight of the reference date.
 * Accepts an optional referenceDate so callers (and tests) can pin the clock.
 */
export function periodStart(
  period: 'daily' | 'weekly' | 'monthly' | 'yearly',
  referenceDate: Date = new Date(),
): Date {
  const d = new Date(referenceDate)
  d.setHours(0, 0, 0, 0)
  d.setMilliseconds(0)
  if (period === 'weekly') {
    const dow = d.getDay() || 7   // Mon=1 … Sun=7
    d.setDate(d.getDate() - (dow - 1))
  } else if (period === 'monthly') {
    d.setDate(1)
  } else if (period === 'yearly') {
    d.setMonth(0, 1)
  }
  return d
}
