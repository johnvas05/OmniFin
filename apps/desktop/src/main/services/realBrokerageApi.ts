import { createHmac } from 'crypto'
import type { MockBrokerageHolding, MockBrokerageAuthResult } from './mockBrokerageApi'
import { MockBrokerageApiService } from './mockBrokerageApi'

// ── Platform routing ──────────────────────────────────────────────────────────

export const REAL_API_PLATFORMS = new Set(['Alpaca', 'Trading 212', 'Binance'])

// Platforms that only need one key (no secret)
export const SINGLE_KEY_PLATFORMS = new Set(['Trading 212'])

// ── Alpaca ────────────────────────────────────────────────────────────────────

// Paper keys start with 'PK', live keys with 'AK'
function alpacaBase(key: string) {
  return key.startsWith('PK') ? 'https://paper-api.alpaca.markets' : 'https://api.alpaca.markets'
}

async function alpacaGet(path: string, key: string, secret: string): Promise<unknown> {
  const res = await fetch(`${alpacaBase(key)}${path}`, {
    headers: { 'APCA-API-KEY-ID': key, 'APCA-API-SECRET-KEY': secret, Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`Alpaca ${res.status}: ${await res.text().catch(() => res.statusText)}`)
  return res.json()
}

function alpacaAssetType(cls: string): MockBrokerageHolding['assetType'] {
  return cls === 'crypto' ? 'crypto' : cls.includes('equity') ? 'stock' : 'other'
}

async function fetchAlpaca(key: string, secret: string): Promise<MockBrokerageAuthResult> {
  const [account, positions] = await Promise.all([
    alpacaGet('/v2/account', key, secret),
    alpacaGet('/v2/positions', key, secret),
  ]) as [
    { portfolio_value: string; currency: string },
    Array<{ symbol: string; qty: string; current_price: string; asset_class: string }>,
  ]

  const currency = account.currency ?? 'USD'
  return {
    portfolioName: `Alpaca ${key.startsWith('PK') ? 'Paper' : 'Live'} Account`,
    currency,
    holdings: positions.map((p) => ({
      ticker:       p.symbol,
      name:         p.symbol,
      quantity:     parseFloat(p.qty),
      currentPrice: parseFloat(p.current_price ?? '0'),
      currency,
      assetType:    alpacaAssetType(p.asset_class),
    })),
  }
}

// ── Trading 212 ───────────────────────────────────────────────────────────────

async function t212Get(path: string, key: string, demo: boolean): Promise<unknown> {
  const base = demo ? 'https://demo.trading212.com/api/v0' : 'https://live.trading212.com/api/v0'
  const res = await fetch(`${base}${path}`, {
    headers: { Authorization: key, Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`T212 ${res.status}: ${await res.text().catch(() => res.statusText)}`)
  return res.json()
}

async function fetchTrading212(key: string): Promise<MockBrokerageAuthResult> {
  // Detect demo vs live by trying demo first
  let demo = true
  let info: { id: number; currencyCode: string }
  try {
    info = await t212Get('/equity/account/info', key, true) as typeof info
  } catch {
    info = await t212Get('/equity/account/info', key, false) as typeof info
    demo = false
  }

  const positions = await t212Get('/equity/portfolio', key, demo) as Array<{
    ticker: string; quantity: number; currentPrice: number
  }>

  const currency = info.currencyCode ?? 'USD'
  return {
    portfolioName: `Trading 212 ${demo ? 'Demo' : 'Live'} Account`,
    currency,
    holdings: positions.map((p) => {
      const ticker = p.ticker.split('_')[0] ?? p.ticker
      return { ticker, name: ticker, quantity: p.quantity, currentPrice: p.currentPrice ?? 0, currency, assetType: 'stock' as const }
    }),
  }
}

// ── Binance ───────────────────────────────────────────────────────────────────

const STABLECOINS = new Set(['USDT', 'USDC', 'BUSD', 'TUSD', 'DAI', 'FDUSD'])

function binanceSign(secret: string, query: string): string {
  return createHmac('sha256', secret).update(query).digest('hex')
}

async function binanceGet(path: string, key: string, secret: string, query = ''): Promise<unknown> {
  const ts    = Date.now()
  const qs    = `${query ? query + '&' : ''}timestamp=${ts}&recvWindow=5000`
  const sig   = binanceSign(secret, qs)
  const url   = `https://api.binance.com${path}?${qs}&signature=${sig}`
  const res   = await fetch(url, { headers: { 'X-MBX-APIKEY': key, Accept: 'application/json' } })
  if (!res.ok) throw new Error(`Binance ${res.status}: ${await res.text().catch(() => res.statusText)}`)
  return res.json()
}

async function binancePriceUSDT(symbol: string): Promise<number> {
  if (STABLECOINS.has(symbol)) return 1
  try {
    const res = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${symbol}USDT`)
    if (!res.ok) return 0
    const data = await res.json() as { price: string }
    return parseFloat(data.price)
  } catch {
    return 0
  }
}

async function fetchBinance(key: string, secret: string): Promise<MockBrokerageAuthResult> {
  const account = await binanceGet('/api/v3/account', key, secret) as {
    balances: Array<{ asset: string; free: string; locked: string }>
  }

  // Filter out dust (< $1 estimated)
  const nonZero = account.balances.filter(
    (b) => parseFloat(b.free) + parseFloat(b.locked) > 0.00001,
  )

  // Fetch prices in parallel (max 20 to avoid rate limits)
  const slice   = nonZero.slice(0, 20)
  const prices  = await Promise.all(slice.map((b) => binancePriceUSDT(b.asset)))

  const holdings: MockBrokerageHolding[] = slice
    .map((b, i) => {
      const qty   = parseFloat(b.free) + parseFloat(b.locked)
      const price = prices[i] ?? 0
      if (price * qty < 1) return null           // skip real dust after price check
      return {
        ticker:       b.asset,
        name:         b.asset,
        quantity:     qty,
        currentPrice: price,
        currency:     'USDT',
        assetType:    (STABLECOINS.has(b.asset) ? 'other' : 'crypto') as MockBrokerageHolding['assetType'],
      }
    })
    .filter((h): h is MockBrokerageHolding => h !== null)

  return { portfolioName: 'Binance Spot Account', currency: 'USDT', holdings }
}

// ── Service ───────────────────────────────────────────────────────────────────

export class RealBrokerageApiService {
  constructor(private readonly fallback: MockBrokerageApiService) {}

  async authenticate(platform: string, apiKey: string, apiSecret: string): Promise<MockBrokerageAuthResult> {
    if (platform === 'Alpaca')      return fetchAlpaca(apiKey, apiSecret)
    if (platform === 'Trading 212') return fetchTrading212(apiKey)
    if (platform === 'Binance')     return fetchBinance(apiKey, apiSecret)
    return this.fallback.authenticate(platform, apiKey, apiSecret)
  }
}
