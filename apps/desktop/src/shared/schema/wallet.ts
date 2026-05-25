import { sqliteTable, text, real, integer } from 'drizzle-orm/sqlite-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'
import { portfolios } from './portfolio'

export const deWallets = sqliteTable('de_wallets', {
  id:          text('id').primaryKey().$defaultFn(() => createId()),
  address:     text('address').notNull().unique(),
  chain:       text('chain').notNull(),
  balance:     real('balance').notNull().default(0),
  currency:    text('currency').notNull().default('ETH'),
  portfolioId: text('portfolio_id').references(() => portfolios.id),
  createdAt:   integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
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
