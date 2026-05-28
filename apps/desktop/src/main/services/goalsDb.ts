import { and, gte, lt, eq, sql } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { expenseGoals, savingsGoals } from '../../shared/schema/goal'
import { transactions } from '../../shared/schema/transaction'
import type { Goal, CreateGoalInput, SavingsGoal } from '../../shared/schema'

function periodStart(period: 'daily' | 'weekly' | 'monthly' | 'yearly'): Date {
  const now = new Date()
  switch (period) {
    case 'daily':
      return new Date(now.getFullYear(), now.getMonth(), now.getDate())
    case 'weekly': {
      const d = new Date(now)
      const day = now.getDay()
      d.setDate(now.getDate() - (day === 0 ? 6 : day - 1))
      d.setHours(0, 0, 0, 0)
      return d
    }
    case 'monthly':
      return new Date(now.getFullYear(), now.getMonth(), 1)
    case 'yearly':
      return new Date(now.getFullYear(), 0, 1)
  }
}

// Legacy service — not used by index.ts (which imports from goals.ts). Kept for reference.
export class DatabaseGoalsService {
  async create(input: CreateGoalInput): Promise<Goal> {
    const id = createId()

    if (input.type === 'savings') {
      await db.insert(savingsGoals).values({
        id,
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

  async list(): Promise<Goal[]> {
    const [expRows, savRows] = await Promise.all([
      db.select().from(expenseGoals),
      db.select().from(savingsGoals),
    ])

    const expense: Goal[] = expRows.map((r) => ({
      type:                  'expense' as const,
      id:                    r.id,
      name:                  r.name,
      limitAmount:           r.limitAmount,
      period:                r.period,
      categoryId:            r.categoryId ?? undefined,
      notificationThreshold: r.notificationThreshold ?? 80,
    }))

    const savings: Goal[] = savRows.map((r) => ({
      type:          'savings' as const,
      id:            r.id,
      name:          r.name,
      targetAmount:  r.targetAmount,
      currentAmount: r.currentAmount,
      dueDate:       r.dueDate ?? undefined,
    }))

    return [...expense, ...savings]
  }

  async delete(goalId: string): Promise<void> {
    await Promise.all([
      db.delete(expenseGoals).where(eq(expenseGoals.id, goalId)),
      db.delete(savingsGoals).where(eq(savingsGoals.id, goalId)),
    ])
  }

  async getSpending(goalId: string): Promise<number> {
    const [goal] = await db.select().from(expenseGoals).where(eq(expenseGoals.id, goalId))
    if (!goal) return 0

    const start = periodStart(goal.period)
    const filters = [
      gte(transactions.date, start),
      lt(transactions.amount, 0),
      ...(goal.categoryId ? [eq(transactions.categoryId, goal.categoryId)] : []),
    ]

    const [row] = await db
      .select({ total: sql<number>`COALESCE(SUM(ABS(${transactions.amount})), 0)` })
      .from(transactions)
      .where(and(...filters))

    return Number(row?.total ?? 0)
  }

  async getSavingsPlan(goalId: string): Promise<SavingsGoal | null> {
    const [goal] = await db.select().from(savingsGoals).where(eq(savingsGoals.id, goalId))
    if (!goal) return null

    const start  = new Date()
    const due    = goal.dueDate ?? new Date(start.getFullYear() + 1, start.getMonth(), start.getDate())
    const months = Math.max(
      1,
      (due.getFullYear() - start.getFullYear()) * 12 + (due.getMonth() - start.getMonth()),
    )
    const remaining     = goal.targetAmount - goal.currentAmount
    const monthlyAmount = Math.round((remaining / months) * 100) / 100
    const progress      = Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))

    return {
      id:             `sp-${goalId}`,
      name:           goal.name,
      goalId,
      amount:         goal.targetAmount,
      startDate:      start,
      dueDate:        due,
      monthlyAmount,
      reservedAmount: goal.currentAmount,
      progress,
      recurring:      false,
    }
  }
}
