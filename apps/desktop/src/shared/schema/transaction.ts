import { mysqlTable, varchar, double, boolean, timestamp, text, mysqlEnum } from 'drizzle-orm/mysql-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'
import { bankAccounts } from './bank'

export const cashTransactions = mysqlTable('cash_transactions', {
  id:          varchar('id',          { length: 32 }).primaryKey().$defaultFn(() => createId()),
  userId:      varchar('user_id',     { length: 32 }).notNull(),
  amount:      double('amount').notNull(),
  description: text('description'),
  categoryId:  varchar('category_id', { length: 32 }),
  date:        timestamp('date',       { fsp: 3 }).notNull(),
  createdAt:   timestamp('created_at', { fsp: 3 }).notNull().$defaultFn(() => new Date()),
})

export const CashTransactionSchema = z.object({
  id:          z.string(),
  userId:      z.string(),
  amount:      z.number(),
  description: z.string().optional(),
  categoryId:  z.string().optional(),
  date:        z.date(),
})

export const AddCashTransactionInput = z.object({
  amount:      z.number(),
  description: z.string().optional(),
  categoryId:  z.string().optional(),
  date:        z.date(),
})

export type CashTransaction = z.infer<typeof CashTransactionSchema>
export type AddCashTransactionInput = z.infer<typeof AddCashTransactionInput>

export const transactions = mysqlTable('transactions', {
  id:          varchar('id',          { length: 32 }).primaryKey().$defaultFn(() => createId()),
  accountId:   varchar('account_id',  { length: 32 }).notNull().references(() => bankAccounts.id),
  amount:      double('amount').notNull(),
  currency:    varchar('currency',    { length: 3 }).notNull().default('EUR'),
  merchant:    varchar('merchant',    { length: 255 }).notNull(),
  description: text('description'),
  categoryId:  varchar('category_id', { length: 32 }),
  status:      mysqlEnum('status', ['pending', 'categorized']).notNull().default('pending'),
  date:        timestamp('date',       { fsp: 3 }).notNull(),
  createdAt:   timestamp('created_at', { fsp: 3 }).notNull().$defaultFn(() => new Date()),
})

export const categories = mysqlTable('categories', {
  id:       varchar('id',   { length: 32 }).primaryKey().$defaultFn(() => createId()),
  name:     varchar('name', { length: 255 }).notNull().unique(),
  icon:     varchar('icon', { length: 16 }),
  isCustom: boolean('is_custom').notNull().default(false),
})

export const merchantMappings = mysqlTable('merchant_mappings', {
  id:          varchar('id',           { length: 32 }).primaryKey().$defaultFn(() => createId()),
  merchantKey: varchar('merchant_key', { length: 255 }).notNull().unique(),
  categoryId:  varchar('category_id',  { length: 32 }).notNull(),
})

export const TransactionSchema = z.object({
  id:          z.string(),
  accountId:   z.string(),
  amount:      z.number(),
  currency:    z.string().default('EUR'),
  merchant:    z.string().min(1),
  description: z.string().optional(),
  categoryId:  z.string().optional(),
  status:      z.enum(['pending', 'categorized']).default('pending'),
  date:        z.date(),
})

export const AssignCategoryInput = z.object({
  transactionId:  z.string(),
  categoryId:     z.string(),
  bulkByMerchant: z.boolean().optional(),
})

export const CreateCategoryInput = z.object({
  name: z.string().min(1).max(50),
  icon: z.string().optional(),
})

export type Transaction = z.infer<typeof TransactionSchema>
export type AssignCategoryInput = z.infer<typeof AssignCategoryInput>
export type CreateCategoryInput = z.infer<typeof CreateCategoryInput>
export type Category = typeof categories.$inferSelect
export type MerchantMapping = typeof merchantMappings.$inferSelect
