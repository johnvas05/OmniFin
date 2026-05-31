export interface ForecastPoint {
  date: Date
  balance: number
}

/**
 * Build a forward-projected balance array from inputs.
 * Extracted from DatabaseLiquidityService for pure-function testability.
 */
export function buildForecastPoints(
  currentBalance: number,
  avgDailyFlow: number,
  period: '1w' | '1m' | '1y',
  referenceDate: Date = new Date(),
): ForecastPoint[] {
  const steps    = period === '1w' ? 7 : period === '1m' ? 30 : 12
  const stepDays = period === '1y' ? 30 : 1

  const points: ForecastPoint[] = []
  let balance = currentBalance

  for (let i = 0; i <= steps; i++) {
    const date = new Date(referenceDate)
    date.setDate(referenceDate.getDate() + i * stepDays)
    points.push({ date, balance: Math.round(balance * 100) / 100 })
    balance += avgDailyFlow * stepDays
  }

  return points
}

/** Sum of all asset categories → net worth. */
export function calcNetWorth(
  bankTotal: number,
  investTotal: number,
  assetTotal: number,
): number {
  return bankTotal + investTotal + assetTotal
}
