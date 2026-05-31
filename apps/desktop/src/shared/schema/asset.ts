import { mysqlTable, varchar, double, timestamp, datetime, text } from 'drizzle-orm/mysql-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const nonLiquidAssets = mysqlTable('non_liquid_assets', {
  id:              varchar('id',       { length: 32 }).primaryKey().$defaultFn(() => createId()),
  userId:          varchar('user_id',  { length: 32 }).notNull().default(''),
  name:            varchar('name',     { length: 255 }).notNull(),
  category:        varchar('category', { length: 64 }).notNull(),
  estimatedValue:  double('estimated_value').notNull(),
  purchasePrice:   double('purchase_price'),
  purchaseDate:    datetime('purchase_date',    { mode: 'date', fsp: 3 }),
  characteristics: text('characteristics'),
  createdAt:       timestamp('created_at',      { fsp: 3 }).notNull().$defaultFn(() => new Date()),
})

export const NonLiquidAssetSchema = z.object({
  id:              z.string(),
  name:            z.string().min(1),
  category:        z.string().min(1),
  estimatedValue:  z.number().nonnegative(),
  purchasePrice:   z.number().optional(),
  purchaseDate:    z.date().optional(),
  characteristics: z.record(z.string(), z.unknown()).optional(),
})

export const AddAssetInput = z.object({
  name:            z.string().min(1).max(100),
  category:        z.string().min(1),
  estimatedValue:  z.number().positive(),
  purchasePrice:   z.number().optional(),
  purchaseDate:    z.date().optional(),
  characteristics: z.record(z.string(), z.unknown()).optional(),
})

export const PriceCheckInput = z.object({
  assetId: z.string(),
})

export const PriceComparisonSchema = z.object({
  assetId:        z.string(),
  suggestedPrice: z.number(),
  currentPrice:   z.number(),
  delta:          z.number(),
  deltaPercent:   z.number(),
  isOutOfRange:   z.boolean(),
  marketUrl:      z.string().optional(),
})

export const UpdateAssetInput = z.object({
  estimatedValue: z.number().positive(),
})

export type NonLiquidAsset = z.infer<typeof NonLiquidAssetSchema>
export type AddAssetInput = z.infer<typeof AddAssetInput>
export type PriceCheckInput = z.infer<typeof PriceCheckInput>
export type PriceComparison = z.infer<typeof PriceComparisonSchema>
export type UpdateAssetInput = z.infer<typeof UpdateAssetInput>
