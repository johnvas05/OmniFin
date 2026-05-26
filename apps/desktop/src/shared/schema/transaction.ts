import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'
import { bankAccounts } from './bank'

export const transactions = sqliteTable('transactions', {
  id:          text('id').primaryKey().$defaultFn(() => createId()),
  accountId:   text('account_id').notNull().references(() => bankAccounts.id),
  amount:      real('amount').notNull(),
  currency:    text('currency').notNull().default('EUR'),
  merchant:    text('merchant').notNull(),
  description: text('description'),
  categoryId:  text('category_id'),
  status:      text('status').notNull().default('pending'),
  date:        integer('date', { mode: 'timestamp' }).notNull(),
  createdAt:   integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const categories = sqliteTable('categories', {
  id:       text('id').primaryKey().$defaultFn(() => createId()),
  name:     text('name').notNull().unique(),
  icon:     text('icon'),
  isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(false),
})

// Persists merchant→category auto-match rules across sessions
export const merchantMappings = sqliteTable('merchant_mappings', {
  id:          text('id').primaryKey().$defaultFn(() => createId()),
  merchantKey: text('merchant_key').notNull().unique(),
  categoryId:  text('category_id').notNull(),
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
