import { sqliteTable, text, real, integer } from 'drizzle-orm/sqlite-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const bankAccounts = sqliteTable('bank_accounts', {
  id:        text('id').primaryKey().$defaultFn(() => createId()),
  bankName:  text('bank_name').notNull(),
  iban:      text('iban').notNull().unique(),
  balance:   real('balance').notNull().default(0),
  currency:  text('currency').notNull().default('EUR'),
  label:     text('label'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const BankAccountSchema = z.object({
  id:       z.string(),
  bankName: z.string().min(1),
  iban:     z.string().min(1),
  balance:  z.number(),
  currency: z.string().default('EUR'),
  label:    z.string().optional(),
})

export const ConnectBankInput = z.object({
  bankName:       z.string().min(1),
  iban:           z.string().min(15).max(34),
  initialBalance: z.number().optional(),
  currency:       z.string().default('EUR'),
  label:          z.string().optional(),
})

export type BankAccount = z.infer<typeof BankAccountSchema>
export type ConnectBankInput = z.infer<typeof ConnectBankInput>
