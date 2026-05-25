import type { PriceCheckInput, PriceComparison } from '../../shared/schema'

export interface PriceCheckService {
  check(input: PriceCheckInput): Promise<PriceComparison>
}

export class MockPriceCheckService implements PriceCheckService {
  async check(input: PriceCheckInput): Promise<PriceComparison> {
    // Simulate a market-based suggested price (±30% of a fictional base)
    const basePrice     = 1000 + Math.random() * 49_000
    const currentPrice  = basePrice * (0.85 + Math.random() * 0.3)
    const suggestedPrice = basePrice
    const delta         = suggestedPrice - currentPrice
    const deltaPercent  = Math.round((delta / currentPrice) * 10000) / 100
    const isOutOfRange  = Math.abs(deltaPercent) > 20

    return {
      assetId:       input.assetId,
      suggestedPrice: Math.round(suggestedPrice * 100) / 100,
      currentPrice:   Math.round(currentPrice * 100) / 100,
      delta:          Math.round(delta * 100) / 100,
      deltaPercent,
      isOutOfRange,
    }
  }
}
