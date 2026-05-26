import { mysqlTable, varchar, double, timestamp } from 'drizzle-orm/mysql-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const bankAccounts = mysqlTable('bank_accounts', {
  id:        varchar('id',         { length: 32 }).primaryKey().$defaultFn(() => createId()),
  bankName:  varchar('bank_name',  { length: 255 }).notNull(),
  iban:      varchar('iban',       { length: 34 }).notNull().unique(),
  balance:   double('balance').notNull().default(0),
  currency:  varchar('currency',   { length: 3 }).notNull().default('EUR'),
  label:     varchar('label',      { length: 255 }),
  createdAt: timestamp('created_at', { fsp: 3 }).notNull().$defaultFn(() => new Date()),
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
