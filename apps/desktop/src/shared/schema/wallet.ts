import { mysqlTable, varchar, double, timestamp } from 'drizzle-orm/mysql-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'
import { portfolios } from './portfolio'

export const deWallets = mysqlTable('de_wallets', {
  id:          varchar('id',           { length: 32 }).primaryKey().$defaultFn(() => createId()),
  address:     varchar('address',      { length: 96 }).notNull().unique(),
  chain:       varchar('chain',        { length: 32 }).notNull(),
  balance:     double('balance').notNull().default(0),
  currency:    varchar('currency',     { length: 8 }).notNull().default('ETH'),
  portfolioId: varchar('portfolio_id', { length: 32 }).references(() => portfolios.id),
  createdAt:   timestamp('created_at', { fsp: 3 }).notNull().$defaultFn(() => new Date()),
})

export const DeWalletSchema = z.object({
  id:          z.string(),
  address:     z.string().min(1),
  chain:       z.string().min(1),
  balance:     z.number(),
  currency:    z.string().default('ETH'),
  portfolioId: z.string().optional(),
})

export type DeWallet = z.infer<typeof DeWalletSchema>
