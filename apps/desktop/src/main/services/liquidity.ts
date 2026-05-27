import { gte, sql } from 'drizzle-orm'
import { db } from '../database'
import { bankAccounts } from '../../shared/schema/bank'
import { transactions } from '../../shared/schema/transaction'
import { investmentAssets } from '../../shared/schema/portfolio'
import { nonLiquidAssets } from '../../shared/schema/asset'
import type { ForecastPoint } from '../../shared/schema'

export interface LiquidityService {
  forecast(period: '1w' | '1m' | '1y'): Promise<ForecastPoint[]>
  getNetWorth(): Promise<number>
}

export class DatabaseLiquidityService implements LiquidityService {
  async forecast(period: '1w' | '1m' | '1y'): Promise<ForecastPoint[]> {
    // Current total balance across all accounts
    const [balRow] = await db
      .select({ total: sql<number>`COALESCE(SUM(${bankAccounts.balance}), 0)` })
      .from(bankAccounts)
    const currentBalance = Number(balRow?.total ?? 0)

    // Average daily net cash flow from the last 90 days of real transactions
    const since = new Date()
    since.setDate(since.getDate() - 90)

    const [flowRow] = await db
      .select({ total: sql<number>`COALESCE(SUM(${transactions.amount}), 0)` })
      .from(transactions)
      .where(gte(transactions.date, since))

    const totalFlow90    = Number(flowRow?.total ?? 0)
    const avgDailyFlow   = totalFlow90 / 90

    // Build forward projection
    const steps    = period === '1w' ? 7 : period === '1m' ? 30 : 12
    const stepDays = period === '1y' ? 30 : 1   // yearly uses ~monthly steps

    const now    = new Date()
    const points: ForecastPoint[] = []
    let balance  = currentBalance

    for (let i = 0; i <= steps; i++) {
      const date = new Date(now)
      date.setDate(now.getDate() + i * stepDays)
      points.push({ date, balance: Math.round(balance * 100) / 100 })
      balance += avgDailyFlow * stepDays
    }

    return points
  }

  async getNetWorth(): Promise<number> {
    const [bankRow] = await db
      .select({ total: sql<number>`COALESCE(SUM(${bankAccounts.balance}), 0)` })
      .from(bankAccounts)

    const [investRow] = await db
      .select({ total: sql<number>`COALESCE(SUM(${investmentAssets.currentPrice} * ${investmentAssets.quantity}), 0)` })
      .from(investmentAssets)

    const [assetRow] = await db
      .select({ total: sql<number>`COALESCE(SUM(${nonLiquidAssets.estimatedValue}), 0)` })
      .from(nonLiquidAssets)

    return (
      Number(bankRow?.total  ?? 0) +
      Number(investRow?.total ?? 0) +
      Number(assetRow?.total  ?? 0)
    )
  }
}

// Kept as offline fallback (no DB connection)
export class MockLiquidityService implements LiquidityService {
  async forecast(period: '1w' | '1m' | '1y'): Promise<ForecastPoint[]> {
    const now    = new Date()
    const steps  = period === '1w' ? 7 : period === '1m' ? 30 : 12
    const stepMs = period === '1y' ? 30 * 86_400_000 : 86_400_000
    const points: ForecastPoint[] = []
    let balance = 0
    for (let i = 0; i <= steps; i++) {
      points.push({ date: new Date(now.getTime() + i * stepMs), balance })
    }
    return points
  }

  async getNetWorth(): Promise<number> {
    return 0
  }
}
