import { eq, and, gte, sql } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { savingsGoals, expenseGoals, savingsPlans } from '../../shared/schema/goal'
import { bankAccounts } from '../../shared/schema/bank'
import { transactions, cashTransactions } from '../../shared/schema/transaction'
import type { Goal, CreateGoalInput, SavingsGoal, CreateObligationInput } from '../../shared/schema'
import { periodStart, monthsBetween, calcMonthlyAmount, calcProgress, applyReservation } from './goalCalc'
import type { AuthService } from './auth'

export interface GoalsService {
  create(input: CreateGoalInput): Promise<Goal>
  list(): Promise<Goal[]>
  delete(goalId: string): Promise<void>
  getSavingsPlan(goalId: string): Promise<SavingsGoal | null>
  addSavings(goalId: string, amount: number): Promise<void>
  getSpending(goalId: string): Promise<number>
  // UC5 Alt Flow 2 – period-end sweep
  sweepExpiredGoals(): Promise<Array<{ name: string; period: string }>>
  // UC11 – savings plan obligations (standalone, no parent goal required)
  createObligation(input: CreateObligationInput): Promise<SavingsGoal>
  listObligations(): Promise<SavingsGoal[]>
  listAllObligations(): Promise<SavingsGoal[]>
  reserveAmount(planId: string, amount: number): Promise<void>
  deleteObligation(planId: string): Promise<void>
  updateObligation(planId: string, name: string, amount: number, startDate: Date, dueDate: Date, recurring: boolean): Promise<SavingsGoal>
  markObligationPaid(planId: string, rescheduleToDate?: Date): Promise<void>
  getObligationAlerts(): Promise<{ dueSoon: Array<{ name: string; daysLeft: number }>; fullyFunded: string[]; overdue: string[] }>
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
    // UC5 Alt Flow 1 — duplicate name guard (case-insensitive)
    if (input.type === 'expense') {
      const [dup] = await db.select({ id: expenseGoals.id }).from(expenseGoals)
        .where(and(eq(expenseGoals.userId, userId), sql`LOWER(${expenseGoals.name}) = ${input.name.toLowerCase()}`))
        .limit(1)
      if (dup) throw new Error(`An expense goal named "${input.name}" already exists.`)
    } else {
      const [dup] = await db.select({ id: savingsGoals.id }).from(savingsGoals)
        .where(and(eq(savingsGoals.userId, userId), sql`LOWER(${savingsGoals.name}) = ${input.name.toLowerCase()}`))
        .limit(1)
      if (dup) throw new Error(`A savings goal named "${input.name}" already exists.`)
    }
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

    const since = periodStart(row.period)

    // Bank transactions
    const userAccounts = await db
      .select({ id: bankAccounts.id })
      .from(bankAccounts)
      .where(eq(bankAccounts.userId, userId))

    let bankTotal = 0
    if (userAccounts.length > 0) {
      const [agg] = await db
        .select({ total: sql<number>`COALESCE(SUM(${transactions.amount}), 0)` })
        .from(transactions)
        .where(and(
          eq(transactions.categoryId, row.categoryId),
          gte(transactions.date, since),
          sql`${transactions.accountId} IN (${sql.join(userAccounts.map((a) => sql`${a.id}`), sql`, `)})`,
        ))
      bankTotal = Number(agg?.total ?? 0)
    }

    // Cash transactions with the same category
    const [cashAgg] = await db
      .select({ total: sql<number>`COALESCE(SUM(${cashTransactions.amount}), 0)` })
      .from(cashTransactions)
      .where(and(
        eq(cashTransactions.userId, userId),
        eq(cashTransactions.categoryId, row.categoryId),
        gte(cashTransactions.date, since),
      ))
    const cashTotal = Number(cashAgg?.total ?? 0)

    return Math.abs(bankTotal + cashTotal)
  }

  async getSavingsPlan(goalId: string): Promise<SavingsGoal | null> {
    const [row] = await db
      .select()
      .from(savingsGoals)
      .where(eq(savingsGoals.id, goalId))
      .limit(1)
    if (!row) return null

    const start         = new Date()
    const due           = row.dueDate ?? new Date(start.getFullYear() + 1, start.getMonth(), start.getDate())
    const months        = monthsBetween(start, due)
    const remaining     = row.targetAmount - row.currentAmount
    const monthlyAmount = calcMonthlyAmount(remaining, months)
    const progress      = calcProgress(row.currentAmount, row.targetAmount)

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

  async addSavings(goalId: string, amount: number): Promise<void> {
    const userId = this.authService.requireUserId()
    const [row]  = await db.select({ id: savingsGoals.id, currentAmount: savingsGoals.currentAmount, targetAmount: savingsGoals.targetAmount })
      .from(savingsGoals)
      .where(and(eq(savingsGoals.id, goalId), eq(savingsGoals.userId, userId)))
      .limit(1)
    if (!row) throw new Error('Savings goal not found.')
    const newAmount = Math.min(row.currentAmount + amount, row.targetAmount)
    await db.update(savingsGoals).set({ currentAmount: newAmount }).where(eq(savingsGoals.id, goalId))
  }

  // ── UC11: Savings-plan obligation CRUD (obligations are standalone) ──────────

  async createObligation(input: CreateObligationInput): Promise<SavingsGoal> {
    const userId = this.authService.requireUserId()
    const id     = createId()
    const months        = monthsBetween(input.startDate, input.dueDate)
    const monthlyAmount = calcMonthlyAmount(input.amount, months)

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

    const { newReserved, newProgress } = applyReservation(row.reservedAmount, amount, row.amount)

    await db
      .update(savingsPlans)
      .set({ reservedAmount: newReserved, progress: newProgress })
      .where(eq(savingsPlans.id, planId))
  }

  async deleteObligation(planId: string): Promise<void> {
    await db.delete(savingsPlans).where(eq(savingsPlans.id, planId))
  }

  // ── UC5 Alt Flow 2: sweep expense goals whose period has elapsed ─────────

  async sweepExpiredGoals(): Promise<Array<{ name: string; period: string }>> {
    const userId = this.authService.requireUserId()
    const rows = await db.select().from(expenseGoals).where(eq(expenseGoals.userId, userId))
    const expired: Array<{ name: string; period: string }> = []
    for (const row of rows) {
      const pStart = periodStart(row.period)
      const createdAt = new Date(row.createdAt as unknown as Date | string)
      if (createdAt < pStart) {
        expired.push({ name: row.name, period: row.period })
        await db.delete(expenseGoals).where(eq(expenseGoals.id, row.id))
      }
    }
    return expired
  }

  // ── UC11 Alt Flow 1: edit obligation ─────────────────────────────────────

  async updateObligation(
    planId: string, name: string, amount: number,
    startDate: Date, dueDate: Date, recurring: boolean,
  ): Promise<SavingsGoal> {
    const months = monthsBetween(startDate, dueDate)
    const monthlyAmount = calcMonthlyAmount(amount, months)
    await db.update(savingsPlans)
      .set({ name, amount, startDate, dueDate, monthlyAmount, recurring })
      .where(eq(savingsPlans.id, planId))
    const [row] = await db.select().from(savingsPlans).where(eq(savingsPlans.id, planId)).limit(1)
    if (!row) throw new Error('Obligation not found')
    return {
      id:             row.id,
      name:           row.name,
      goalId:         row.goalId ?? undefined,
      amount:         row.amount,
      startDate:      new Date(row.startDate as unknown as Date | string),
      dueDate:        new Date(row.dueDate as unknown as Date | string),
      monthlyAmount:  row.monthlyAmount,
      reservedAmount: row.reservedAmount,
      progress:       row.progress,
      recurring:      row.recurring,
    }
  }

  // ── UC11 Steps 8–11: mark as paid, auto-restart recurring cycle ──────────

  async markObligationPaid(planId: string, rescheduleToDate?: Date): Promise<void> {
    const [row] = await db.select().from(savingsPlans).where(eq(savingsPlans.id, planId)).limit(1)
    if (!row) return

    if (row.recurring) {
      const oldStart = new Date(row.startDate as unknown as Date | string)
      const oldDue   = new Date(row.dueDate   as unknown as Date | string)
      const periodMs = monthsBetween(oldStart, oldDue)

      const newStartDate = oldDue
      const newDueDate   = rescheduleToDate ?? new Date(
        oldDue.getFullYear(),
        oldDue.getMonth() + periodMs,
        oldDue.getDate(),
      )
      const newMonths        = monthsBetween(newStartDate, newDueDate)
      const newMonthlyAmount = calcMonthlyAmount(row.amount, newMonths)

      await db.insert(savingsPlans).values({
        id:             createId(),
        userId:         row.userId,
        name:           row.name,
        goalId:         row.goalId,
        amount:         row.amount,
        startDate:      newStartDate,
        dueDate:        newDueDate,
        monthlyAmount:  newMonthlyAmount,
        reservedAmount: 0,
        progress:       0,
        recurring:      true,
      })
    }

    await db.delete(savingsPlans).where(eq(savingsPlans.id, planId))
  }

  // ── UC11 Steps 5–7: due-date & completion alerts ─────────────────────────

  async getObligationAlerts(): Promise<{
    dueSoon:     Array<{ name: string; daysLeft: number }>
    fullyFunded: string[]
    overdue:     string[]
  }> {
    const userId = this.authService.requireUserId()
    const rows   = await db.select().from(savingsPlans).where(eq(savingsPlans.userId, userId))

    const now    = new Date()
    const soonMs = 7 * 24 * 60 * 60 * 1000

    const dueSoon:     Array<{ name: string; daysLeft: number }> = []
    const fullyFunded: string[] = []
    const overdue:     string[] = []

    for (const row of rows) {
      const dueDate  = new Date(row.dueDate as unknown as Date | string)
      const isFunded = row.reservedAmount >= row.amount

      if (isFunded) {
        fullyFunded.push(row.name)
      } else if (dueDate < now) {
        overdue.push(row.name)
      } else if (dueDate.getTime() - now.getTime() <= soonMs) {
        const daysLeft = Math.ceil((dueDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
        dueSoon.push({ name: row.name, daysLeft })
      }
    }

    return { dueSoon, fullyFunded, overdue }
  }
}
