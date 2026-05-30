import type { PriceCheckInput, PriceComparison } from '../../shared/schema'
import type { NonLiquidAsset } from '../../shared/schema'
import type { PriceCheckService } from './priceCheck'

// ── Vehicle depreciation (industry-standard curve) ────────────────────────────
// Year 1: -20%, Year 2: -15%, Year 3-5: -12%/yr, Year 6+: -10%/yr

function depreciatedValue(purchasePrice: number, manufactureYear: number): number {
  const age = Math.max(0, new Date().getFullYear() - manufactureYear)
  let value = purchasePrice
  for (let y = 0; y < age; y++) {
    const rate = y === 0 ? 0.20 : y <= 2 ? 0.15 : y <= 5 ? 0.12 : 0.10
    value *= (1 - rate)
  }
  return Math.round(value * 100) / 100
}

function autoScout24Url(make: string, model: string, year: number): string {
  const params = new URLSearchParams({
    make:     make,
    model:    model,
    yearfrom: String(Math.max(1990, year - 2)),
    yearto:   String(year + 1),
    sort:     'standard',
    desc:     '0',
    ustate:   'N,U',
    cy:       'GR',
    atype:    'C',
  })
  return `https://www.autoscout24.gr/lst?${params.toString()}`
}

// ── NHTSA VIN lookup (US NHTSA API — works for most international VINs too) ──

export interface VehicleInfo {
  make:  string
  model: string
  year:  number
}

export async function lookupVin(vin: string): Promise<VehicleInfo | null> {
  try {
    const res = await fetch(
      `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(vin)}?format=json`,
    )
    if (!res.ok) return null
    const data = await res.json() as {
      Results: Array<{ Make: string; Model: string; ModelYear: string; ErrorCode: string }>
    }
    const r = data.Results?.[0]
    if (!r || r.ErrorCode !== '0') return null
    const year = parseInt(r.ModelYear, 10)
    if (!r.Make || !r.Model || isNaN(year)) return null
    return {
      make:  r.Make.trim(),
      model: r.Model.trim(),
      year,
    }
  } catch {
    return null
  }
}

// ── Deterministic fallback for non-vehicle categories ─────────────────────────

const CATEGORY_DEVIATION: Record<string, number> = {
  'Real Estate': 0.12,
  'Jewelry':     0.28,
  'Art':         0.35,
  'Electronics': 0.22,
  'Other':       0.20,
}

function seededRandom(seed: string): number {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = Math.imul(31, h) + seed.charCodeAt(i) | 0
  return ((h >>> 0) % 1_000_000) / 1_000_000
}

// ── Service ───────────────────────────────────────────────────────────────────

export class RealPriceCheckService implements PriceCheckService {
  async vinLookup(vin: string) { return lookupVin(vin) }

  async check(input: PriceCheckInput, asset?: NonLiquidAsset | null): Promise<PriceComparison> {
    if (asset?.category === 'Vehicle') return this._vehicle(input, asset)
    return this._generic(input, asset)
  }

  private _vehicle(input: PriceCheckInput, asset: NonLiquidAsset): PriceComparison {
    const chars        = (asset.characteristics ?? {}) as Record<string, unknown>
    const make         = chars.make  as string | undefined
    const model        = chars.model as string | undefined
    const year         = chars.year  ? Number(chars.year) : new Date().getFullYear() - 5
    const baseCost     = asset.purchasePrice ?? asset.estimatedValue
    const suggestedPrice = depreciatedValue(baseCost, year)
    const delta        = Math.round((suggestedPrice - asset.estimatedValue) * 100) / 100
    const deltaPercent = Math.round((delta / asset.estimatedValue) * 10_000) / 100
    const marketUrl    = make && model ? autoScout24Url(make, model, year) : undefined

    return {
      assetId:       input.assetId,
      suggestedPrice,
      currentPrice:  asset.estimatedValue,
      delta,
      deltaPercent,
      isOutOfRange:  Math.abs(deltaPercent) > 15,
      marketUrl,
    }
  }

  private _generic(input: PriceCheckInput, asset?: NonLiquidAsset | null): PriceComparison {
    const estimatedValue = asset?.estimatedValue ?? 10_000
    const category       = asset?.category ?? 'Other'
    const deviation      = CATEGORY_DEVIATION[category] ?? 0.20
    const r              = seededRandom(input.assetId)
    const marketFactor   = 1 + (r * 2 - 1) * deviation
    const suggestedPrice = Math.round(estimatedValue * marketFactor * 100) / 100
    const delta          = Math.round((suggestedPrice - estimatedValue) * 100) / 100
    const deltaPercent   = Math.round((delta / estimatedValue) * 10_000) / 100

    return {
      assetId:       input.assetId,
      suggestedPrice,
      currentPrice:  estimatedValue,
      delta,
      deltaPercent,
      isOutOfRange:  Math.abs(deltaPercent) > deviation * 100,
    }
  }
}
