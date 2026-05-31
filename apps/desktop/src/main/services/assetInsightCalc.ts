import type { Asset, AssetInsight, AssetPricePoint } from '../../shared/schema'

// ── Synthetic per-asset price history + risk (UC8 alt-flow 1) ─────────────────
// A real implementation would pull OHLC data from a market-data API. Until then
// we synthesize a deterministic series so the drill-down chart/risk are stable
// across re-opens and unit-testable. Seeded by symbol/id — NO Date.now()/random.

// Approx. daily step magnitude per asset class (fraction of price).
const VOLATILITY: Record<Asset['assetType'], number> = {
  crypto: 0.06,
  stock:  0.025,
  etf:    0.02,
  bond:   0.008,
  other:  0.03,
}

// Baseline risk per asset class; escalated one level if realized volatility is extreme.
const RISK_BASE: Record<Asset['assetType'], 'low' | 'medium' | 'high'> = {
  crypto: 'high',
  stock:  'medium',
  etf:    'medium',
  bond:   'low',
  other:  'medium',
}

// Deterministic pseudo-random in [0,1) from a string seed + index (sine-hash idiom).
function seededUnit(seed: string, i: number): number {
  let h = 0
  const s = `${seed}:${i}`
  for (let j = 0; j < s.length; j++) h = (Math.imul(31, h) + s.charCodeAt(j)) | 0
  const x = Math.sin(Math.abs(h) + 1) * 10000
  return x - Math.floor(x)
}

function escalate(level: 'low' | 'medium' | 'high'): 'low' | 'medium' | 'high' {
  return level === 'low' ? 'medium' : 'high'
}

export function buildAssetInsight(
  asset: Pick<Asset, 'id' | 'symbol' | 'currentPrice' | 'assetType'>,
  points = 30,
): AssetInsight {
  const vol  = VOLATILITY[asset.assetType] ?? 0.03
  const seed = asset.symbol || asset.id

  // Multiplicative daily steps, then scale so the LAST point equals currentPrice.
  const steps: number[] = []
  for (let i = 0; i < points; i++) {
    const r = seededUnit(seed, i) * 2 - 1 // [-1, 1)
    steps.push(1 + r * vol)
  }
  const raw: number[] = [1]
  for (let i = 0; i < points; i++) raw.push(raw[i]! * steps[i]!)
  const scale = asset.currentPrice / raw[raw.length - 1]!

  const today = new Date()
  const history: AssetPricePoint[] = raw.map((v, i) => {
    const d = new Date(today)
    d.setDate(d.getDate() - (points - i))
    return { date: d, price: Math.max(v * scale, 0) }
  })

  const first = history[0]!.price
  const last  = history[history.length - 1]!.price
  const changePct = first > 0 ? ((last - first) / first) * 100 : 0

  // Realized volatility = mean absolute daily return, as a percentage.
  const avgAbsStep   = steps.reduce((s, st) => s + Math.abs(st - 1), 0) / (steps.length || 1)
  const volatilityPct = avgAbsStep * 100

  let risk = RISK_BASE[asset.assetType] ?? 'medium'
  if (volatilityPct > 5) risk = escalate(risk)

  return { history, risk, changePct, volatilityPct }
}
