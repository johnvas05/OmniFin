import { mysqlTable, varchar, double, timestamp, uniqueIndex } from 'drizzle-orm/mysql-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

// ── ISO 7064 MOD-97-10 checksum (RFC 3166 / ECBS) ────────────────────────────
// Moves the first 4 chars to the end, converts letters to digits (A=10…Z=35),
// then verifies the resulting number mod 97 equals 1.
export function validateIbanChecksum(iban: string): boolean {
  const upper = iban.replace(/\s+/g, '').toUpperCase()
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(upper)) return false
  const rearranged = upper.slice(4) + upper.slice(0, 4)
  const numeric    = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55))
  let remainder    = BigInt(0)
  for (const ch of numeric) {
    remainder = (remainder * 10n + BigInt(parseInt(ch, 10))) % 97n
  }
  return remainder === 1n
}

export const bankAccounts = mysqlTable('bank_accounts', {
  id:        varchar('id',         { length: 32 }).primaryKey().$defaultFn(() => createId()),
  userId:    varchar('user_id',    { length: 32 }).notNull().default(''),
  bankName:  varchar('bank_name',  { length: 255 }).notNull(),
  iban:      varchar('iban',       { length: 34 }).notNull(),
  balance:   double('balance').notNull().default(0),
  currency:  varchar('currency',   { length: 3 }).notNull().default('EUR'),
  label:     varchar('label',      { length: 255 }),
  createdAt: timestamp('created_at', { fsp: 3 }).notNull().$defaultFn(() => new Date()),
}, (table) => [
  uniqueIndex('bank_accounts_user_iban_unique').on(table.userId, table.iban),
])

export const BankAccountSchema = z.object({
  id:       z.string(),
  bankName: z.string().min(1),
  iban:     z.string().min(1),
  balance:  z.number(),
  currency: z.string().default('EUR'),
  label:    z.string().optional(),
})

export const ConnectBankInput = z.object({
  bankName: z.string().min(1),
  username: z.string().min(1),
  password: z.string().min(1),
  label:    z.string().optional(),
})

export type BankAccount = z.infer<typeof BankAccountSchema>
export type ConnectBankInput = z.infer<typeof ConnectBankInput>

// ── Connection health (UC8 — dashboard connectivity check / auth-error flow) ──
export type BankConnectionStatus = {
  accountId: string
  bankName:  string
  label?:    string
  status:    'connected' | 'auth_error'
}
