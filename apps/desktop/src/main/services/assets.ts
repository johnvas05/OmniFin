import { eq } from 'drizzle-orm'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { nonLiquidAssets } from '../../shared/schema/asset'
import type { NonLiquidAsset, AddAssetInput } from '../../shared/schema'
import type { AuthService } from './auth'

export interface AssetService {
  add(input: AddAssetInput): Promise<NonLiquidAsset>
  list(): Promise<NonLiquidAsset[]>
  get(assetId: string): Promise<NonLiquidAsset | null>
  update(assetId: string, estimatedValue: number): Promise<NonLiquidAsset>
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
  constructor(private authService: AuthService) {}

  async list(): Promise<NonLiquidAsset[]> {
    const userId = this.authService.requireUserId()
    const rows = await db
      .select()
      .from(nonLiquidAssets)
      .where(eq(nonLiquidAssets.userId, userId))
      .orderBy(nonLiquidAssets.createdAt)
    return rows.map(toAsset)
  }

  async get(assetId: string): Promise<NonLiquidAsset | null> {
    const rows = await db.select().from(nonLiquidAssets).where(eq(nonLiquidAssets.id, assetId)).limit(1)
    return rows.length > 0 ? toAsset(rows[0]!) : null
  }

  async update(assetId: string, estimatedValue: number): Promise<NonLiquidAsset> {
    await db.update(nonLiquidAssets).set({ estimatedValue }).where(eq(nonLiquidAssets.id, assetId))
    const updated = await this.get(assetId)
    if (!updated) throw new Error('Asset not found')
    return updated
  }

  async delete(assetId: string): Promise<void> {
    await db.delete(nonLiquidAssets).where(eq(nonLiquidAssets.id, assetId))
  }

  async add(input: AddAssetInput): Promise<NonLiquidAsset> {
    const userId = this.authService.requireUserId()
    const id = createId()
    await db.insert(nonLiquidAssets).values({
      id,
      userId,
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
