import type { ForecastPoint } from '../../shared/schema'
import type { BankingService } from './banking'

export interface LiquidityService {
  forecast(period: '1w' | '1m' | '1y'): Promise<ForecastPoint[]>
  getNetWorth(): Promise<number>
}

export class MockLiquidityService implements LiquidityService {
  constructor(private readonly banking: BankingService) {}

  async forecast(period: '1w' | '1m' | '1y'): Promise<ForecastPoint[]> {
    const totalBalance = await this.banking.getTotalBalance()
    const now          = new Date()
    const points: ForecastPoint[] = []

    const steps = period === '1w' ? 7 : period === '1m' ? 30 : 12
    const stepMs =
      period === '1w'
        ? 86_400_000          // 1 day
        : period === '1m'
        ? 86_400_000          // 1 day
        : 30 * 86_400_000     // ~1 month

    let balance = totalBalance
    for (let i = 0; i <= steps; i++) {
      const date = new Date(now.getTime() + i * stepMs)
      // Simple model: random ±2% daily noise + -50/month recurring expenses
      const noise = (Math.random() - 0.52) * balance * 0.02
      balance = Math.round((balance + noise) * 100) / 100
      points.push({ date, balance })
    }

    return points
  }

  async getNetWorth(): Promise<number> {
    return this.banking.getTotalBalance()
  }
}
