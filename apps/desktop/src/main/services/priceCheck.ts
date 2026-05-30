import type { PriceCheckInput, PriceComparison } from '../../shared/schema'
import type { NonLiquidAsset } from '../../shared/schema'

export interface PriceCheckService {
  check(input: PriceCheckInput, asset?: NonLiquidAsset | null): Promise<PriceComparison>
  vinLookup(vin: string): Promise<{ make: string; model: string; year: number } | null>
}

// Category-specific deviation (±%) before flagging as out-of-range
const CATEGORY_DEVIATION: Record<string, number> = {
  'Vehicle':     0.15,
  'Real Estate': 0.12,
  'Jewelry':     0.28,
  'Art':         0.35,
  'Electronics': 0.22,
  'Other':       0.20,
}

// Deterministic pseudo-random in [0,1) seeded by assetId string
function seededRandom(seed: string): number {
  let h = 0
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(31, h) + seed.charCodeAt(i) | 0
  }
  return ((h >>> 0) % 1_000_000) / 1_000_000
}

// Vehicle depreciation: ~20% first year, ~15% subsequent years
function vehicleAgeAdjustment(characteristics?: Record<string, unknown>): number {
  const currentYear = new Date().getFullYear()
  const year = characteristics?.year ? Number(characteristics.year) : currentYear - 4
  const age = Math.max(0, currentYear - year)
  // Residual value factor relative to a 4-year-old car (near-neutral)
  const residual = Math.pow(0.85, age) / Math.pow(0.85, 4)
  return residual
}

export class MockPriceCheckService implements PriceCheckService {
  async vinLookup(_vin: string) { return null }

  async check(input: PriceCheckInput, asset?: NonLiquidAsset | null): Promise<PriceComparison> {
    const category       = asset?.category ?? 'Other'
    const estimatedValue = asset?.estimatedValue ?? 10_000
    const deviation      = CATEGORY_DEVIATION[category] ?? 0.20

    // Deterministic factor: same asset always gets same comparison result
    const r = seededRandom(input.assetId)
    // Map r → [-deviation, +deviation] range, centered slightly around 0
    let marketFactor = 1 + (r * 2 - 1) * deviation

    // For vehicles: apply depreciation-adjusted correction
    if (category === 'Vehicle' && asset?.characteristics) {
      const ageAdj = vehicleAgeAdjustment(asset.characteristics as Record<string, unknown>)
      marketFactor = marketFactor * ageAdj
    }

    // For real estate: if area known, use price-per-sqm variance
    if (category === 'Real Estate' && asset?.characteristics) {
      const chars = asset.characteristics as Record<string, unknown>
      const area = chars.area ? Number(chars.area) : 0
      if (area > 0) {
        const pricePerSqm = estimatedValue / area
        // Market comparables: ±12% on price-per-sqm
        const comparablePerSqm = pricePerSqm * marketFactor
        marketFactor = (area * comparablePerSqm) / estimatedValue
      }
    }

    const suggestedPrice = Math.round(estimatedValue * marketFactor * 100) / 100
    const delta          = Math.round((suggestedPrice - estimatedValue) * 100) / 100
    const deltaPercent   = Math.round((delta / estimatedValue) * 10_000) / 100
    const threshold      = (CATEGORY_DEVIATION[category] ?? 0.20) * 100
    const isOutOfRange   = Math.abs(deltaPercent) > threshold

    return {
      assetId:       input.assetId,
      suggestedPrice,
      currentPrice:  estimatedValue,
      delta,
      deltaPercent,
      isOutOfRange,
    }
  }
}
