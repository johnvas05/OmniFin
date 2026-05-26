import type { NonLiquidAsset, AddAssetInput } from '../../shared/schema'

export interface AssetService {
  add(input: AddAssetInput): Promise<NonLiquidAsset>
  list(): Promise<NonLiquidAsset[]>
}

export class MockAssetService implements AssetService {
  // Seed data lives in apps/desktop/seeds/mock-data.sql — this in-memory mock
  // starts empty; rewrite as a Database*Service to read from the
  // `non_liquid_assets` table.
  private assets: NonLiquidAsset[] = []

  async add(input: AddAssetInput): Promise<NonLiquidAsset> {
    const asset: NonLiquidAsset = {
      id:              `na${Date.now()}`,
      name:            input.name,
      category:        input.category,
      estimatedValue:  input.estimatedValue,
      purchasePrice:   input.purchasePrice,
      purchaseDate:    input.purchaseDate,
      characteristics: input.characteristics,
    }
    this.assets.push(asset)
    return asset
  }

  async list(): Promise<NonLiquidAsset[]> { return this.assets }
}
