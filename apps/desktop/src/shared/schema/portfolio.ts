import { sqliteTable, text, real, integer } from 'drizzle-orm/sqlite-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const portfolios = sqliteTable('portfolios', {
  id:         text('id').primaryKey().$defaultFn(() => createId()),
  name:       text('name').notNull(),
  platform:   text('platform').notNull(),
  type:       text('type', { enum: ['brokerage', 'crypto'] }).notNull().default('brokerage'),
  totalValue: real('total_value').notNull().default(0),
  currency:   text('currency').notNull().default('EUR'),
  createdAt:  integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const investmentAssets = sqliteTable('investment_assets', {
  id:           text('id').primaryKey().$defaultFn(() => createId()),
  portfolioId:  text('portfolio_id').notNull().references(() => portfolios.id),
  symbol:       text('symbol').notNull(),
  name:         text('name').notNull(),
  quantity:     real('quantity').notNull(),
  currentPrice: real('current_price').notNull(),
  currency:     text('currency').notNull().default('EUR'),
  assetType:    text('asset_type', {
    enum: ['stock', 'etf', 'bond', 'crypto', 'other'],
  }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
})

export const PortfolioSchema = z.object({
  id:         z.string(),
  name:       z.string().min(1),
  platform:   z.string().min(1),
  type:       z.enum(['brokerage', 'crypto']),
  totalValue: z.number(),
  currency:   z.string().default('EUR'),
})

export const AssetSchema = z.object({
  id:           z.string(),
  portfolioId:  z.string(),
  symbol:       z.string(),
  name:         z.string(),
  quantity:     z.number(),
  currentPrice: z.number(),
  currency:     z.string().default('EUR'),
  assetType:    z.enum(['stock', 'etf', 'bond', 'crypto', 'other']),
})

export const ConnectPortfolioInput = z.object({
  platform: z.string().min(1),
  type:     z.enum(['brokerage', 'crypto']),
  name:     z.string().min(1),
})

export type Portfolio = z.infer<typeof PortfolioSchema>
export type Asset = z.infer<typeof AssetSchema>
export type ConnectPortfolioInput = z.infer<typeof ConnectPortfolioInput>
