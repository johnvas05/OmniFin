import { mysqlTable, varchar, double, timestamp, mysqlEnum } from 'drizzle-orm/mysql-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const portfolios = mysqlTable('portfolios', {
  id:         varchar('id',       { length: 32 }).primaryKey().$defaultFn(() => createId()),
  userId:     varchar('user_id',  { length: 32 }).notNull().default(''),
  name:       varchar('name',     { length: 255 }).notNull(),
  platform:   varchar('platform', { length: 255 }).notNull(),
  type:       mysqlEnum('type', ['brokerage', 'crypto']).notNull().default('brokerage'),
  totalValue: double('total_value').notNull().default(0),
  currency:   varchar('currency', { length: 3 }).notNull().default('EUR'),
  createdAt:  timestamp('created_at', { fsp: 3 }).notNull().$defaultFn(() => new Date()),
})

export const investmentAssets = mysqlTable('investment_assets', {
  id:           varchar('id',           { length: 32 }).primaryKey().$defaultFn(() => createId()),
  portfolioId:  varchar('portfolio_id', { length: 32 }).notNull().references(() => portfolios.id),
  symbol:       varchar('symbol',       { length: 32 }).notNull(),
  name:         varchar('name',         { length: 255 }).notNull(),
  quantity:     double('quantity').notNull(),
  currentPrice: double('current_price').notNull(),
  currency:     varchar('currency',     { length: 3 }).notNull().default('EUR'),
  assetType:    mysqlEnum('asset_type', ['stock', 'etf', 'bond', 'crypto', 'other']).notNull(),
  updatedAt:    timestamp('updated_at', { fsp: 3 }).notNull().$defaultFn(() => new Date()),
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
  username: z.string().min(1),
  password: z.string().default(''),   // empty for single-key platforms (Trading 212)
  label:    z.string().optional(),
})

export const PortfolioLookupResult = z.object({
  portfolioName: z.string(),
  currency:      z.string(),
  holdings:      z.array(z.object({
    ticker:       z.string(),
    name:         z.string(),
    quantity:     z.number(),
    currentPrice: z.number(),
    currency:     z.string(),
    assetType:    z.enum(['stock', 'etf', 'bond', 'crypto', 'other']),
  })),
})

export type Portfolio = z.infer<typeof PortfolioSchema>
export type Asset = z.infer<typeof AssetSchema>
export type ConnectPortfolioInput = z.infer<typeof ConnectPortfolioInput>
export type PortfolioLookupResult = z.infer<typeof PortfolioLookupResult>

// ── Per-asset insight (UC8 alt-flow 1 — price chart + risk drill-down) ────────
export type AssetPricePoint = { date: Date; price: number }
export type AssetInsight = {
  history:       AssetPricePoint[]
  risk:          'low' | 'medium' | 'high'
  changePct:     number
  volatilityPct: number
}
