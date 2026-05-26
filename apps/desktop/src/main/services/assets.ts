import { eq } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { nonLiquidAssets } from '../../shared/schema/asset'
import type { NonLiquidAsset, AddAssetInput } from '../../shared/schema'

export interface AssetService {
  add(input: AddAssetInput): Promise<NonLiquidAsset>
  list(): Promise<NonLiquidAsset[]>
  delete(assetId: string): Promise<void>
}

type AssetRow = typeof nonLiquidAssets.$inferSelect

function toAsset(row: AssetRow): NonLiquidAsset {
  return {
    id:              row.id,
    name:            row.name,
    category:        row.category,
    estimatedValue:  row.estimatedValue,
    purchasePrice:   row.purchasePrice ?? undefined,
    purchaseDate:    row.purchaseDate ?? undefined,
    characteristics: row.characteristics
      ? (JSON.parse(row.characteristics) as Record<string, unknown>)
      : undefined,
  }
}

export class DatabaseAssetService implements AssetService {
  async list(): Promise<NonLiquidAsset[]> {
    const rows = await db.select().from(nonLiquidAssets).orderBy(nonLiquidAssets.createdAt)
    return rows.map(toAsset)
  }

  async delete(assetId: string): Promise<void> {
    await db.delete(nonLiquidAssets).where(eq(nonLiquidAssets.id, assetId))
  }

  async add(input: AddAssetInput): Promise<NonLiquidAsset> {
    const id = createId()
    await db.insert(nonLiquidAssets).values({
      id,
      name:            input.name,
      category:        input.category,
      estimatedValue:  input.estimatedValue,
      purchasePrice:   input.purchasePrice ?? null,
      purchaseDate:    input.purchaseDate ?? null,
      characteristics: input.characteristics ? JSON.stringify(input.characteristics) : null,
    })
    return {
      id,
      name:            input.name,
      category:        input.category,
      estimatedValue:  input.estimatedValue,
      purchasePrice:   input.purchasePrice,
      purchaseDate:    input.purchaseDate,
      characteristics: input.characteristics,
    }
  }
}
