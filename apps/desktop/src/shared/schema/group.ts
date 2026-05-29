import { mysqlTable, varchar, double, boolean, timestamp, mysqlEnum } from 'drizzle-orm/mysql-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const groups = mysqlTable('groups', {
  id:          varchar('id',          { length: 32 }).primaryKey().$defaultFn(() => createId()),
  userId:      varchar('user_id',     { length: 32 }).notNull().default(''),
  name:        varchar('name',        { length: 255 }).notNull(),
  description: varchar('description', { length: 1024 }),
  createdAt:   timestamp('created_at', { fsp: 3 }).notNull().$defaultFn(() => new Date()),
})

export const groupMembers = mysqlTable('group_members', {
  id:      varchar('id',       { length: 32 }).primaryKey().$defaultFn(() => createId()),
  groupId: varchar('group_id', { length: 32 }).notNull().references(() => groups.id),
  name:    varchar('name',     { length: 255 }).notNull(),
  userId:  varchar('user_id',  { length: 32 }),
  isDummy: boolean('is_dummy').notNull().default(false),
})

export const groupExpenses = mysqlTable('group_expenses', {
  id:            varchar('id',             { length: 32 }).primaryKey().$defaultFn(() => createId()),
  groupId:       varchar('group_id',       { length: 32 }).notNull().references(() => groups.id),
  paidById:      varchar('paid_by_id',     { length: 32 }).notNull().references(() => groupMembers.id),
  amount:        double('amount').notNull(),
  currency:      varchar('currency',       { length: 3 }).notNull().default('EUR'),
  description:   varchar('description',    { length: 1024 }).notNull(),
  date:          timestamp('date',         { fsp: 3 }).notNull(),
  transactionId: varchar('transaction_id', { length: 32 }),
  createdAt:     timestamp('created_at',   { fsp: 3 }).notNull().$defaultFn(() => new Date()),
})

export const expenseSplits = mysqlTable('expense_splits', {
  id:        varchar('id',         { length: 32 }).primaryKey().$defaultFn(() => createId()),
  expenseId: varchar('expense_id', { length: 32 }).notNull().references(() => groupExpenses.id),
  memberId:  varchar('member_id',  { length: 32 }).notNull().references(() => groupMembers.id),
  amount:    double('amount').notNull(),
  isPaid:    boolean('is_paid').notNull().default(false),
})

export const groupInvites = mysqlTable('group_invites', {
  id:           varchar('id',             { length: 32 }).primaryKey().$defaultFn(() => createId()),
  groupId:      varchar('group_id',       { length: 32 }).notNull().references(() => groups.id),
  token:        varchar('token',          { length: 64 }).notNull(),
  targetUserId: varchar('target_user_id', { length: 255 }),
  status:       mysqlEnum('status', ['pending', 'accepted', 'revoked']).notNull().default('pending'),
  createdAt:    timestamp('created_at',   { fsp: 3 }).notNull().$defaultFn(() => new Date()),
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

export const GroupInviteSchema = z.object({
  id:           z.string(),
  groupId:      z.string(),
  token:        z.string(),
  targetUserId: z.string().optional(),
  status:       z.enum(['pending', 'accepted', 'revoked']),
  createdAt:    z.date(),
  link:         z.string(),
})

export const GroupInviteWithGroupSchema = GroupInviteSchema.extend({
  groupName: z.string(),
})

export const CreateInviteInput = z.object({
  groupId:      z.string(),
  targetUserId: z.string().optional(),
})

export type Group = z.infer<typeof GroupSchema>
export type CreateGroupInput = z.infer<typeof CreateGroupInput>
export type AddExpenseInput = z.infer<typeof AddExpenseInput>
export type GroupExpense = z.infer<typeof GroupExpenseSchema>
export type MemberBalance = z.infer<typeof MemberBalanceSchema>
export type GroupMember = z.infer<typeof GroupMemberSchema>
export type GroupExpenseDetail = z.infer<typeof GroupExpenseDetailSchema>
export type GroupInvite = z.infer<typeof GroupInviteSchema>
export type GroupInviteWithGroup = z.infer<typeof GroupInviteWithGroupSchema>
export type CreateInviteInput = z.infer<typeof CreateInviteInput>
