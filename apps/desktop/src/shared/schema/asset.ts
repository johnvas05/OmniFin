import { sqliteTable, text, real, integer } from 'drizzle-orm/sqlite-core'
import { createId } from '@paralleldrive/cuid2'
import { z } from 'zod'

export const nonLiquidAssets = sqliteTable('non_liquid_assets', {
  id:              text('id').primaryKey().$defaultFn(() => createId()),
  name:            text('name').notNull(),
  category:        text('category').notNull(),
  estimatedValue:  real('estimated_value').notNull(),
  purchasePrice:   real('purchase_price'),
  purchaseDate:    integer('purchase_date', { mode: 'timestamp' }),
  characteristics: text('characteristics'), // stored as JSON
  createdAt:       integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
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
})

export type NonLiquidAsset = z.infer<typeof NonLiquidAssetSchema>
export type AddAssetInput = z.infer<typeof AddAssetInput>
export type PriceCheckInput = z.infer<typeof PriceCheckInput>
export type PriceComparison = z.infer<typeof PriceComparisonSchema>
