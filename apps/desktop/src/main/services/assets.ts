import type { NonLiquidAsset, AddAssetInput } from '../../shared/schema'

export interface AssetService {
  add(input: AddAssetInput): Promise<NonLiquidAsset>
  list(): Promise<NonLiquidAsset[]>
}

export class MockAssetService implements AssetService {
  private assets: NonLiquidAsset[] = [
    {
      id:             'na1',
      name:           'Toyota Corolla 2020',
      category:       'Vehicle',
      estimatedValue: 12500,
      purchasePrice:  18000,
      purchaseDate:   new Date('2020-03-15'),
    },
    {
      id:             'na2',
      name:           'Studio Apartment Thessaloniki',
      category:       'Real Estate',
      estimatedValue: 95000,
      purchasePrice:  80000,
      purchaseDate:   new Date('2018-06-01'),
    },
  ]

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
