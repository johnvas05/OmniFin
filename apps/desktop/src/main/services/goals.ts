import { eq, and, gte, sql } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { savingsGoals, expenseGoals, savingsPlans } from '../../shared/schema/goal'
import { transactions } from '../../shared/schema/transaction'
import type { Goal, CreateGoalInput, SavingsGoal, CreateObligationInput, ObligationWithGoal } from '../../shared/schema'

export interface GoalsService {
  create(input: CreateGoalInput): Promise<Goal>
  list(): Promise<Goal[]>
  delete(goalId: string): Promise<void>
  getSavingsPlan(goalId: string): Promise<SavingsGoal | null>
  getSpending(goalId: string): Promise<number>
  // UC11 – savings plan obligations
  createObligation(input: CreateObligationInput): Promise<SavingsGoal>
  listObligations(goalId: string): Promise<SavingsGoal[]>
  listAllObligations(): Promise<ObligationWithGoal[]>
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
    type:        'expense',
    id:          row.id,
    name:        row.name,
    limitAmount: row.limitAmount,
    period:      row.period,
    categoryId:  row.categoryId ?? undefined,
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
  async list(): Promise<Goal[]> {
    const [s, e] = await Promise.all([
      db.select().from(savingsGoals),
      db.select().from(expenseGoals),
    ])
    return [...s.map(toSavings), ...e.map(toExpense)]
  }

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
    await db.insert(expenseGoals).values({
      id,
      name:        input.name,
      limitAmount: input.limitAmount,
      period:      input.period ?? 'monthly',
      categoryId:  input.categoryId ?? null,
    })
    return {
      type:        'expense',
      id,
      name:        input.name,
      limitAmount: input.limitAmount,
      period:      input.period ?? 'monthly',
      categoryId:  input.categoryId,
    }
  }

  async delete(goalId: string): Promise<void> {
    // The goal lives in either table; issue both deletes — at most one matches.
    await db.delete(savingsGoals).where(eq(savingsGoals.id, goalId))
    await db.delete(expenseGoals).where(eq(expenseGoals.id, goalId))
  }

  async getSpending(goalId: string): Promise<number> {
    const [row] = await db
      .select()
      .from(expenseGoals)
      .where(eq(expenseGoals.id, goalId))
      .limit(1)
    if (!row || !row.categoryId) return 0

    const since = periodStart(row.period)
    const [agg] = await db
      .select({ total: sql<number>`COALESCE(SUM(${transactions.amount}), 0)` })
      .from(transactions)
      .where(and(
        eq(transactions.categoryId, row.categoryId),
        gte(transactions.date, since),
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

  // ── UC11: Savings-plan obligation CRUD ─────────────────────────────────────

  async createObligation(input: CreateObligationInput): Promise<SavingsGoal> {
    const id     = createId()
    const months = Math.max(
      1,
      (input.dueDate.getFullYear() - input.startDate.getFullYear()) * 12 +
        (input.dueDate.getMonth() - input.startDate.getMonth()),
    )
    const monthlyAmount = Math.round((input.amount / months) * 100) / 100

    await db.insert(savingsPlans).values({
      id,
      goalId:         input.goalId,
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
      goalId:         input.goalId,
      amount:         input.amount,
      startDate:      input.startDate,
      dueDate:        input.dueDate,
      monthlyAmount,
      reservedAmount: 0,
      progress:       0,
      recurring:      input.recurring ?? false,
    }
  }

  async listObligations(goalId: string): Promise<SavingsGoal[]> {
    const rows = await db
      .select()
      .from(savingsPlans)
      .where(eq(savingsPlans.goalId, goalId))
      .orderBy(savingsPlans.dueDate)
    return rows.map((r) => ({
      id:             r.id,
      goalId:         r.goalId,
      amount:         r.amount,
      startDate:      r.startDate,
      dueDate:        r.dueDate,
      monthlyAmount:  r.monthlyAmount,
      reservedAmount: r.reservedAmount,
      progress:       r.progress,
      recurring:      r.recurring,
    }))
  }

  async listAllObligations(): Promise<ObligationWithGoal[]> {
    const rows = await db
      .select({
        id:             savingsPlans.id,
        goalId:         savingsPlans.goalId,
        amount:         savingsPlans.amount,
        startDate:      savingsPlans.startDate,
        dueDate:        savingsPlans.dueDate,
        monthlyAmount:  savingsPlans.monthlyAmount,
        reservedAmount: savingsPlans.reservedAmount,
        progress:       savingsPlans.progress,
        recurring:      savingsPlans.recurring,
        goalName:       savingsGoals.name,
      })
      .from(savingsPlans)
      .innerJoin(savingsGoals, eq(savingsPlans.goalId, savingsGoals.id))
      .orderBy(savingsPlans.dueDate)
    return rows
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
