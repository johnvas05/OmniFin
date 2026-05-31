import { mysqlTable, varchar, double, boolean, int, timestamp, datetime, mysqlEnum } from 'drizzle-orm/mysql-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const savingsGoals = mysqlTable('savings_goals', {
  id:            varchar('id',      { length: 32 }).primaryKey().$defaultFn(() => createId()),
  userId:        varchar('user_id', { length: 32 }).notNull().default(''),
  name:          varchar('name',    { length: 255 }).notNull(),
  targetAmount:  double('target_amount').notNull(),
  currentAmount: double('current_amount').notNull().default(0),
  dueDate:       datetime('due_date',     { mode: 'date', fsp: 3 }),
  createdAt:     timestamp('created_at',  { fsp: 3 }).notNull().$defaultFn(() => new Date()),
})

export const expenseGoals = mysqlTable('expense_goals', {
  id:                    varchar('id',          { length: 32 }).primaryKey().$defaultFn(() => createId()),
  userId:                varchar('user_id',     { length: 32 }).notNull().default(''),
  name:                  varchar('name',        { length: 255 }).notNull(),
  limitAmount:           double('limit_amount').notNull(),
  period:                mysqlEnum('period', ['daily', 'weekly', 'monthly', 'yearly']).notNull().default('monthly'),
  categoryId:            varchar('category_id', { length: 32 }),
  notificationThreshold: int('notification_threshold').notNull().default(80),
  createdAt:             timestamp('created_at', { fsp: 3 }).notNull().$defaultFn(() => new Date()),
})

export const savingsPlans = mysqlTable('savings_plans', {
  id:             varchar('id',      { length: 32 }).primaryKey().$defaultFn(() => createId()),
  userId:         varchar('user_id', { length: 32 }).notNull().default(''),
  name:           varchar('name',    { length: 255 }).notNull(),
  goalId:         varchar('goal_id', { length: 32 }).references(() => savingsGoals.id),  // nullable — obligations are standalone
  amount:         double('amount').notNull(),
  startDate:      datetime('start_date', { mode: 'date', fsp: 3 }).notNull(),
  dueDate:        datetime('due_date',   { mode: 'date', fsp: 3 }).notNull(),
  monthlyAmount:  double('monthly_amount').notNull(),
  reservedAmount: double('reserved_amount').notNull().default(0),
  progress:       double('progress').notNull().default(0),
  recurring:      boolean('recurring').notNull().default(false),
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
  type:                  z.literal('expense'),
  id:                    z.string(),
  name:                  z.string(),
  limitAmount:           z.number(),
  period:                z.enum(['daily', 'weekly', 'monthly', 'yearly']),
  categoryId:            z.string().nullable().optional(),
  notificationThreshold: z.number().int().min(1).max(99).default(80),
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
    type:                  z.literal('expense'),
    name:                  z.string().min(1),
    limitAmount:           z.number().positive(),
    period:                z.enum(['daily', 'weekly', 'monthly', 'yearly']).default('monthly'),
    categoryId:            z.string().optional(),
    notificationThreshold: z.number().int().min(1).max(99).default(80).optional(),
  }),
])

export const SavingsPlanSchema = z.object({
  id:             z.string(),
  name:           z.string(),
  goalId:         z.string().nullable().optional(),
  amount:         z.number(),
  startDate:      z.date(),
  dueDate:        z.date(),
  monthlyAmount:  z.number(),
  reservedAmount: z.number(),
  progress:       z.number().min(0).max(100),
  recurring:      z.boolean(),
})

export const CreateObligationInput = z.object({
  name:      z.string().min(1),
  amount:    z.number().positive(),
  startDate: z.date(),
  dueDate:   z.date(),
  recurring: z.boolean().default(false),
})

export const ForecastPointSchema = z.object({
  date:    z.date(),
  balance: z.number(),
  label:   z.string().optional(),
})

export type Goal                  = z.infer<typeof GoalSchema>
export type CreateGoalInput       = z.infer<typeof CreateGoalInput>
export type SavingsGoal           = z.infer<typeof SavingsPlanSchema>
export type CreateObligationInput = z.infer<typeof CreateObligationInput>
export type ForecastPoint         = z.infer<typeof ForecastPointSchema>
