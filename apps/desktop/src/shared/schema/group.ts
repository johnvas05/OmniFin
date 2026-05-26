import { sqliteTable, text, real, integer } from 'drizzle-orm/sqlite-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const groups = sqliteTable('groups', {
  id:          text('id').primaryKey().$defaultFn(() => createId()),
  name:        text('name').notNull(),
  description: text('description'),
  createdAt:   integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const groupMembers = sqliteTable('group_members', {
  id:      text('id').primaryKey().$defaultFn(() => createId()),
  groupId: text('group_id').notNull().references(() => groups.id),
  name:    text('name').notNull(),
  userId:  text('user_id'),
  isDummy: integer('is_dummy', { mode: 'boolean' }).notNull().default(false),
})

export const groupExpenses = sqliteTable('group_expenses', {
  id:            text('id').primaryKey().$defaultFn(() => createId()),
  groupId:       text('group_id').notNull().references(() => groups.id),
  paidById:      text('paid_by_id').notNull().references(() => groupMembers.id),
  amount:        real('amount').notNull(),
  currency:      text('currency').notNull().default('EUR'),
  description:   text('description').notNull(),
  date:          integer('date', { mode: 'timestamp' }).notNull(),
  transactionId: text('transaction_id'),
  createdAt:     integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const expenseSplits = sqliteTable('expense_splits', {
  id:        text('id').primaryKey().$defaultFn(() => createId()),
  expenseId: text('expense_id').notNull().references(() => groupExpenses.id),
  memberId:  text('member_id').notNull().references(() => groupMembers.id),
  amount:    real('amount').notNull(),
  isPaid:    integer('is_paid', { mode: 'boolean' }).notNull().default(false),
})

export const GroupSchema = z.object({
  id:          z.string(),
  name:        z.string().min(1),
  description: z.string().optional(),
})

export const CreateGroupInput = z.object({
  name:        z.string().min(1).max(100),
  description: z.string().optional(),
})

export const AddExpenseInput = z.object({
  groupId:       z.string(),
  paidById:      z.string(),
  amount:        z.number().positive(),
  currency:      z.string().default('EUR'),
  description:   z.string().min(1),
  date:          z.date().optional(),
  splitAmong:    z.array(z.string()).min(1),
  transactionId: z.string().optional(),
})

export const GroupExpenseSchema = z.object({
  id:            z.string(),
  groupId:       z.string(),
  paidById:      z.string(),
  amount:        z.number(),
  currency:      z.string(),
  description:   z.string(),
  date:          z.date(),
  transactionId: z.string().optional(),
})

export const MemberBalanceSchema = z.object({
  memberId:   z.string(),
  memberName: z.string(),
  owes: z.array(
    z.object({ to: z.string(), toName: z.string(), amount: z.number() })
  ),
  isOwed: z.array(
    z.object({ from: z.string(), fromName: z.string(), amount: z.number() })
  ),
  netBalance: z.number(),
})

export const GroupMemberSchema = z.object({
  id:      z.string(),
  name:    z.string(),
  isDummy: z.boolean(),
})

export const GroupExpenseDetailSchema = GroupExpenseSchema.extend({
  paidByName: z.string(),
  splitAmong: z.array(z.object({
    memberId:   z.string(),
    memberName: z.string(),
    amount:     z.number(),
  })),
})

export type Group = z.infer<typeof GroupSchema>
export type CreateGroupInput = z.infer<typeof CreateGroupInput>
export type AddExpenseInput = z.infer<typeof AddExpenseInput>
export type GroupExpense = z.infer<typeof GroupExpenseSchema>
export type MemberBalance = z.infer<typeof MemberBalanceSchema>
export type GroupMember = z.infer<typeof GroupMemberSchema>
export type GroupExpenseDetail = z.infer<typeof GroupExpenseDetailSchema>
