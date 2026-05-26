import { sqliteTable, text, real, integer } from 'drizzle-orm/sqlite-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const savingsGoals = sqliteTable('savings_goals', {
  id:            text('id').primaryKey().$defaultFn(() => createId()),
  name:          text('name').notNull(),
  targetAmount:  real('target_amount').notNull(),
  currentAmount: real('current_amount').notNull().default(0),
  dueDate:       integer('due_date', { mode: 'timestamp' }),
  createdAt:     integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const expenseGoals = sqliteTable('expense_goals', {
  id:          text('id').primaryKey().$defaultFn(() => createId()),
  name:        text('name').notNull(),
  limitAmount: real('limit_amount').notNull(),
  period:      text('period', {
    enum: ['daily', 'weekly', 'monthly', 'yearly'],
  }).notNull().default('monthly'),
  categoryId: text('category_id'),
  createdAt:  integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const savingsPlans = sqliteTable('savings_plans', {
  id:             text('id').primaryKey().$defaultFn(() => createId()),
  goalId:         text('goal_id').notNull().references(() => savingsGoals.id),
  amount:         real('amount').notNull(),
  startDate:      integer('start_date', { mode: 'timestamp' }).notNull(),
  dueDate:        integer('due_date', { mode: 'timestamp' }).notNull(),
  monthlyAmount:  real('monthly_amount').notNull(),
  reservedAmount: real('reserved_amount').notNull().default(0),
  progress:       real('progress').notNull().default(0),
  recurring:      integer('recurring', { mode: 'boolean' }).notNull().default(false),
})

const SavingsGoalRowSchema = z.object({
  type:          z.literal('savings'),
  id:            z.string(),
  name:          z.string(),
  targetAmount:  z.number(),
  currentAmount: z.number(),
  dueDate:       z.date().nullable().optional(),
})

const ExpenseGoalRowSchema = z.object({
  type:        z.literal('expense'),
  id:          z.string(),
  name:        z.string(),
  limitAmount: z.number(),
  period:      z.enum(['daily', 'weekly', 'monthly', 'yearly']),
  categoryId:  z.string().nullable().optional(),
})

export const GoalSchema = z.discriminatedUnion('type', [
  SavingsGoalRowSchema,
  ExpenseGoalRowSchema,
])

export const CreateGoalInput = z.discriminatedUnion('type', [
  z.object({
    type:         z.literal('savings'),
    name:         z.string().min(1),
    targetAmount: z.number().positive(),
    dueDate:      z.date().optional(),
  }),
  z.object({
    type:        z.literal('expense'),
    name:        z.string().min(1),
    limitAmount: z.number().positive(),
    period:      z.enum(['daily', 'weekly', 'monthly', 'yearly']).default('monthly'),
    categoryId:  z.string().optional(),
  }),
])

export const SavingsPlanSchema = z.object({
  id:             z.string(),
  goalId:         z.string(),
  amount:         z.number(),
  startDate:      z.date(),
  dueDate:        z.date(),
  monthlyAmount:  z.number(),
  reservedAmount: z.number(),
  progress:       z.number().min(0).max(100),
  recurring:      z.boolean(),
})

export const ForecastPointSchema = z.object({
  date:    z.date(),
  balance: z.number(),
  label:   z.string().optional(),
})

// ── Obligations (UC11) ──────────────────────────────────────────────
export const ObligationSchema = z.object({
  id:             z.string(),
  name:           z.string(),
  amount:         z.number(),
  dueDate:        z.date(),
  monthlyAmount:  z.number(),
  reservedAmount: z.number(),
  progress:       z.number().min(0).max(100),
  recurring:      z.boolean(),
  status:         z.enum(['active', 'completed', 'overdue']),
})

export const CreateObligationInput = z.object({
  name:      z.string().min(1),
  amount:    z.number().positive(),
  dueDate:   z.string().or(z.date()),
  recurring: z.boolean().default(false),
})

export type Goal = z.infer<typeof GoalSchema>
export type CreateGoalInput = z.infer<typeof CreateGoalInput>
export type SavingsGoal = z.infer<typeof SavingsPlanSchema>
export type ForecastPoint = z.infer<typeof ForecastPointSchema>
export type Obligation = z.infer<typeof ObligationSchema>
export type CreateObligationInput = z.infer<typeof CreateObligationInput>

