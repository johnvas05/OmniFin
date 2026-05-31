import { describe, it, expect } from 'vitest'
import { buildAssetInsight } from '../../src/main/services/assetInsightCalc'
import type { Asset } from '../../src/shared/schema'

function asset(o: Partial<Asset> = {}): Pick<Asset, 'id' | 'symbol' | 'currentPrice' | 'assetType'> {
  return { id: 'a1', symbol: 'AAPL', currentPrice: 190, assetType: 'stock', ...o }
}

describe('buildAssetInsight', () => {
  it('returns points + 1 history entries', () => {
    expect(buildAssetInsight(asset(), 30).history).toHaveLength(31)
    expect(buildAssetInsight(asset(), 10).history).toHaveLength(11)
  })

  it('ends the series exactly at currentPrice', () => {
    const ins = buildAssetInsight(asset({ currentPrice: 250 }))
    expect(ins.history.at(-1)!.price).toBeCloseTo(250, 6)
  })

  it('history dates are chronological (oldest first, newest last)', () => {
    const ins = buildAssetInsight(asset())
    for (let i = 1; i < ins.history.length; i++) {
      expect(ins.history[i]!.date.getTime()).toBeGreaterThan(ins.history[i - 1]!.date.getTime())
    }
  })

  it('is deterministic — same input yields identical output', () => {
    const a = buildAssetInsight(asset())
    const b = buildAssetInsight(asset())
    expect(a.history.map((p) => p.price)).toEqual(b.history.map((p) => p.price))
    expect(a.risk).toBe(b.risk)
    expect(a.changePct).toBe(b.changePct)
  })

  it('maps base risk per asset class', () => {
    expect(buildAssetInsight(asset({ assetType: 'crypto' })).risk).toBe('high')
    expect(buildAssetInsight(asset({ assetType: 'bond' })).risk).toBe('low')
    expect(buildAssetInsight(asset({ assetType: 'stock' })).risk).toBe('medium')
    expect(buildAssetInsight(asset({ assetType: 'etf' })).risk).toBe('medium')
  })

  it('reports a finite changePct and a non-negative volatility', () => {
    const ins = buildAssetInsight(asset())
    expect(Number.isFinite(ins.changePct)).toBe(true)
    expect(ins.volatilityPct).toBeGreaterThanOrEqual(0)
  })

  it('crypto is more volatile than a bond (same seed)', () => {
    const crypto = buildAssetInsight(asset({ assetType: 'crypto' }))
    const bond   = buildAssetInsight(asset({ assetType: 'bond' }))
    expect(crypto.volatilityPct).toBeGreaterThan(bond.volatilityPct)
  })

  it('never produces a negative price', () => {
    const ins = buildAssetInsight(asset({ currentPrice: 5, assetType: 'crypto' }))
    expect(ins.history.every((p) => p.price >= 0)).toBe(true)
  })
})
