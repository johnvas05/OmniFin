import { and, eq, gte, inArray, sql } from 'drizzle-orm'
import { db } from '../database'
import { bankAccounts } from '../../shared/schema/bank'
import { transactions } from '../../shared/schema/transaction'
import { investmentAssets, portfolios } from '../../shared/schema/portfolio'
import { nonLiquidAssets } from '../../shared/schema/asset'
import type { ForecastPoint } from '../../shared/schema'
import type { AuthService } from './auth'

export interface LiquidityService {
  forecast(period: '1w' | '1m' | '1y'): Promise<ForecastPoint[]>
  getNetWorth(): Promise<number>
}

export class DatabaseLiquidityService implements LiquidityService {
  constructor(private authService: AuthService) {}

  async forecast(period: '1w' | '1m' | '1y'): Promise<ForecastPoint[]> {
    const userId = this.authService.requireUserId()

    const [balRow] = await db
      .select({ total: sql<number>`COALESCE(SUM(${bankAccounts.balance}), 0)` })
      .from(bankAccounts)
      .where(eq(bankAccounts.userId, userId))
    const currentBalance = Number(balRow?.total ?? 0)

    const since = new Date()
    since.setDate(since.getDate() - 90)

    // Get user's account IDs for transaction filtering
    const userAccounts = await db
      .select({ id: bankAccounts.id })
      .from(bankAccounts)
      .where(eq(bankAccounts.userId, userId))

    let totalFlow90 = 0
    if (userAccounts.length > 0) {
      const accountIds = userAccounts.map((a) => a.id)
      const [flowRow] = await db
        .select({ total: sql<number>`COALESCE(SUM(${transactions.amount}), 0)` })
        .from(transactions)
        .where(and(inArray(transactions.accountId, accountIds), gte(transactions.date, since)))
      totalFlow90 = Number(flowRow?.total ?? 0)
    }
    const avgDailyFlow = totalFlow90 / 90

    const steps    = period === '1w' ? 7 : period === '1m' ? 30 : 12
    const stepDays = period === '1y' ? 30 : 1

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
    const userId = this.authService.requireUserId()

    const [bankRow] = await db
      .select({ total: sql<number>`COALESCE(SUM(${bankAccounts.balance}), 0)` })
      .from(bankAccounts)
      .where(eq(bankAccounts.userId, userId))

    const [investRow] = await db
      .select({ total: sql<number>`COALESCE(SUM(${investmentAssets.currentPrice} * ${investmentAssets.quantity}), 0)` })
      .from(investmentAssets)
      .innerJoin(portfolios, eq(investmentAssets.portfolioId, portfolios.id))
      .where(eq(portfolios.userId, userId))

    const [assetRow] = await db
      .select({ total: sql<number>`COALESCE(SUM(${nonLiquidAssets.estimatedValue}), 0)` })
      .from(nonLiquidAssets)
      .where(eq(nonLiquidAssets.userId, userId))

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
