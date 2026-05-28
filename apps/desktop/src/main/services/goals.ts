import { eq, and, gte, sql } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { savingsGoals, expenseGoals, savingsPlans } from '../../shared/schema/goal'
import { bankAccounts } from '../../shared/schema/bank'
import { transactions } from '../../shared/schema/transaction'
import type { Goal, CreateGoalInput, SavingsGoal, CreateObligationInput } from '../../shared/schema'
import type { AuthService } from './auth'

export interface GoalsService {
  create(input: CreateGoalInput): Promise<Goal>
  list(): Promise<Goal[]>
  delete(goalId: string): Promise<void>
  getSavingsPlan(goalId: string): Promise<SavingsGoal | null>
  getSpending(goalId: string): Promise<number>
  // UC11 – savings plan obligations (standalone, no parent goal required)
  createObligation(input: CreateObligationInput): Promise<SavingsGoal>
  listObligations(): Promise<SavingsGoal[]>
  listAllObligations(): Promise<SavingsGoal[]>
  reserveAmount(planId: string, amount: number): Promise<void>
  deleteObligation(planId: string): Promise<void>
}

type SavingsRow = typeof savingsGoals.$inferSelect
type ExpenseRow = typeof expenseGoals.$inferSelect

function toSavings(row: SavingsRow): Goal {
  return {
    type:          'savings',
    id:            row.id,
    name:          row.name,
    targetAmount:  row.targetAmount,
    currentAmount: row.currentAmount,
    dueDate:       row.dueDate ?? undefined,
  }
}

function toExpense(row: ExpenseRow): Goal {
  return {
    type:                  'expense',
    id:                    row.id,
    name:                  row.name,
    limitAmount:           row.limitAmount,
    period:                row.period,
    categoryId:            row.categoryId ?? undefined,
    notificationThreshold: row.notificationThreshold ?? 80,
  }
}

function periodStart(period: 'daily' | 'weekly' | 'monthly' | 'yearly'): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  if (period === 'weekly') {
    const dow = d.getDay() || 7
    d.setDate(d.getDate() - (dow - 1))
  } else if (period === 'monthly') {
    d.setDate(1)
  } else if (period === 'yearly') {
    d.setMonth(0, 1)
  }
  return d
}

export class DatabaseGoalsService implements GoalsService {
  constructor(private authService: AuthService) {}

  async list(): Promise<Goal[]> {
    const userId = this.authService.requireUserId()
    const [s, e] = await Promise.all([
      db.select().from(savingsGoals).where(eq(savingsGoals.userId, userId)),
      db.select().from(expenseGoals).where(eq(expenseGoals.userId, userId)),
    ])
    return [...s.map(toSavings), ...e.map(toExpense)]
  }

  async create(input: CreateGoalInput): Promise<Goal> {
    const userId = this.authService.requireUserId()
    const id = createId()
    if (input.type === 'savings') {
      await db.insert(savingsGoals).values({
        id,
        userId,
        name:          input.name,
        targetAmount:  input.targetAmount,
        currentAmount: 0,
        dueDate:       input.dueDate ?? null,
      })
      return {
        type:          'savings',
        id,
        name:          input.name,
        targetAmount:  input.targetAmount,
        currentAmount: 0,
        dueDate:       input.dueDate,
      }
    }
    const threshold = input.notificationThreshold ?? 80
    await db.insert(expenseGoals).values({
      id,
      userId,
      name:                  input.name,
      limitAmount:           input.limitAmount,
      period:                input.period ?? 'monthly',
      categoryId:            input.categoryId ?? null,
      notificationThreshold: threshold,
    })
    return {
      type:                  'expense',
      id,
      name:                  input.name,
      limitAmount:           input.limitAmount,
      period:                input.period ?? 'monthly',
      categoryId:            input.categoryId,
      notificationThreshold: threshold,
    }
  }

  async delete(goalId: string): Promise<void> {
    // The goal lives in either table; issue both deletes — at most one matches.
    await db.delete(savingsGoals).where(eq(savingsGoals.id, goalId))
    await db.delete(expenseGoals).where(eq(expenseGoals.id, goalId))
  }

  async getSpending(goalId: string): Promise<number> {
    const userId = this.authService.requireUserId()
    const [row] = await db
      .select()
      .from(expenseGoals)
      .where(and(eq(expenseGoals.id, goalId), eq(expenseGoals.userId, userId)))
      .limit(1)
    if (!row || !row.categoryId) return 0

    // Only count transactions from this user's bank accounts
    const userAccounts = await db
      .select({ id: bankAccounts.id })
      .from(bankAccounts)
      .where(eq(bankAccounts.userId, userId))
    if (userAccounts.length === 0) return 0

    const since = periodStart(row.period)
    const [agg] = await db
      .select({ total: sql<number>`COALESCE(SUM(${transactions.amount}), 0)` })
      .from(transactions)
      .where(and(
        eq(transactions.categoryId, row.categoryId),
        gte(transactions.date, since),
        sql`${transactions.accountId} IN (${sql.join(userAccounts.map((a) => sql`${a.id}`), sql`, `)})`,
      ))
    return Math.abs(Number(agg?.total ?? 0))
  }

  async getSavingsPlan(goalId: string): Promise<SavingsGoal | null> {
    const [row] = await db
      .select()
      .from(savingsGoals)
      .where(eq(savingsGoals.id, goalId))
      .limit(1)
    if (!row) return null

    const start  = new Date()
    const due    = row.dueDate ?? new Date(start.getFullYear() + 1, start.getMonth(), start.getDate())
    const months = Math.max(
      1,
      (due.getFullYear() - start.getFullYear()) * 12 + (due.getMonth() - start.getMonth()),
    )
    const remaining     = row.targetAmount - row.currentAmount
    const monthlyAmount = Math.round((remaining / months) * 100) / 100
    const progress      = Math.round((row.currentAmount / row.targetAmount) * 100)

    return {
      id:             `sp-${goalId}`,
      name:           row.name,
      goalId,
      amount:         row.targetAmount,
      startDate:      start,
      dueDate:        due,
      monthlyAmount,
      reservedAmount: row.currentAmount,
      progress,
      recurring:      false,
    }
  }

  // ── UC11: Savings-plan obligation CRUD (obligations are standalone) ──────────

  async createObligation(input: CreateObligationInput): Promise<SavingsGoal> {
    const userId = this.authService.requireUserId()
    const id     = createId()
    const months = Math.max(
      1,
      (input.dueDate.getFullYear() - input.startDate.getFullYear()) * 12 +
        (input.dueDate.getMonth() - input.startDate.getMonth()),
    )
    const monthlyAmount = Math.round((input.amount / months) * 100) / 100

    await db.insert(savingsPlans).values({
      id,
      userId,
      name:           input.name,
      amount:         input.amount,
      startDate:      input.startDate,
      dueDate:        input.dueDate,
      monthlyAmount,
      reservedAmount: 0,
      progress:       0,
      recurring:      input.recurring ?? false,
    })

    return {
      id,
      name:           input.name,
      amount:         input.amount,
      startDate:      input.startDate,
      dueDate:        input.dueDate,
      monthlyAmount,
      reservedAmount: 0,
      progress:       0,
      recurring:      input.recurring ?? false,
    }
  }

  async listObligations(): Promise<SavingsGoal[]> {
    return this.listAllObligations()
  }

  async listAllObligations(): Promise<SavingsGoal[]> {
    const userId = this.authService.requireUserId()
    const rows = await db
      .select()
      .from(savingsPlans)
      .where(eq(savingsPlans.userId, userId))
      .orderBy(savingsPlans.dueDate)
    return rows.map((r) => ({
      id:             r.id,
      name:           r.name,
      goalId:         r.goalId ?? undefined,
      amount:         r.amount,
      startDate:      r.startDate,
      dueDate:        r.dueDate,
      monthlyAmount:  r.monthlyAmount,
      reservedAmount: r.reservedAmount,
      progress:       r.progress,
      recurring:      r.recurring,
    }))
  }

  async reserveAmount(planId: string, amount: number): Promise<void> {
    const [row] = await db
      .select()
      .from(savingsPlans)
      .where(eq(savingsPlans.id, planId))
      .limit(1)
    if (!row) return

    const newReserved = Math.min(row.reservedAmount + amount, row.amount)
    const newProgress = Math.round((newReserved / row.amount) * 100)

    await db
      .update(savingsPlans)
      .set({ reservedAmount: newReserved, progress: newProgress })
      .where(eq(savingsPlans.id, planId))
  }

  async deleteObligation(planId: string): Promise<void> {
    await db.delete(savingsPlans).where(eq(savingsPlans.id, planId))
  }
}
