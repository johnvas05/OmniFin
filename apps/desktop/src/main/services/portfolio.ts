import { eq } from 'drizzle-orm'
import { isAddress } from 'viem'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { portfolios, investmentAssets } from '../../shared/schema/portfolio'
import { deWallets } from '../../shared/schema/wallet'
import type { Portfolio, Asset, ConnectPortfolioInput, PortfolioLookupResult } from '../../shared/schema'
import type { AuthService } from './auth'
import type { RealBrokerageApiService } from './realBrokerageApi'

export interface PortfolioService {
  list(): Promise<Portfolio[]>
  connect(input: ConnectPortfolioInput): Promise<Portfolio>
  delete(portfolioId: string): Promise<void>
  getAssets(portfolioId: string): Promise<Asset[]>
  getAssetById(assetId: string): Promise<Asset | null>
  connectWallet(address: string, chain: string): Promise<Portfolio>
  lookup(platform: string, username: string, password: string): Promise<PortfolioLookupResult>
  refreshPrices(portfolioId: string): Promise<Asset[]>
}

type PortfolioRow = typeof portfolios.$inferSelect
type AssetRow     = typeof investmentAssets.$inferSelect

function toPortfolio(row: PortfolioRow): Portfolio {
  return {
    id:         row.id,
    name:       row.name,
    platform:   row.platform,
    type:       row.type,
    totalValue: row.totalValue,
    currency:   row.currency,
  }
}

function toAsset(row: AssetRow): Asset {
  return {
    id:           row.id,
    portfolioId:  row.portfolioId,
    symbol:       row.symbol,
    name:         row.name,
    quantity:     row.quantity,
    currentPrice: row.currentPrice,
    currency:     row.currency,
    assetType:    row.assetType,
  }
}

export class DatabasePortfolioService implements PortfolioService {
  constructor(
    private authService:    AuthService,
    private brokerageApi:   RealBrokerageApiService,
    private finnhubKey:     string | undefined,
  ) {}

  async list(): Promise<Portfolio[]> {
    const userId = this.authService.requireUserId()
    const rows = await db
      .select()
      .from(portfolios)
      .where(eq(portfolios.userId, userId))
      .orderBy(portfolios.createdAt)
    return rows.map(toPortfolio)
  }

  async getAssets(portfolioId: string): Promise<Asset[]> {
    this.authService.requireUserId()
    const rows = await db
      .select()
      .from(investmentAssets)
      .where(eq(investmentAssets.portfolioId, portfolioId))
    return rows.map(toAsset)
  }

  async getAssetById(assetId: string): Promise<Asset | null> {
    this.authService.requireUserId()
    const [row] = await db
      .select()
      .from(investmentAssets)
      .where(eq(investmentAssets.id, assetId))
    return row ? toAsset(row) : null
  }

  async delete(portfolioId: string): Promise<void> {
    await db.delete(investmentAssets).where(eq(investmentAssets.portfolioId, portfolioId))
    await db.delete(deWallets).where(eq(deWallets.portfolioId, portfolioId))
    await db.delete(portfolios).where(eq(portfolios.id, portfolioId))
  }

  private async _insertPortfolio(
    userId:     string,
    name:       string,
    platform:   string,
    type:       'brokerage' | 'crypto',
    totalValue: number,
    currency:   string,
  ): Promise<Portfolio> {
    const id = createId()
    await db.insert(portfolios).values({ id, userId, name, platform, type, totalValue, currency })
    return { id, name, platform, type, totalValue, currency }
  }

  async connect(input: ConnectPortfolioInput): Promise<Portfolio> {
    const userId = this.authService.requireUserId()

    const brokerageData = await this.brokerageApi.authenticate(
      input.platform, input.username, input.password,
    )

    const totalValue = brokerageData.holdings.reduce(
      (sum, h) => sum + h.quantity * h.currentPrice, 0,
    )

    const portfolio = await this._insertPortfolio(
      userId,
      input.label ?? brokerageData.portfolioName,
      input.platform,
      'brokerage',
      totalValue,
      brokerageData.currency,
    )

    if (brokerageData.holdings.length > 0) {
      await db.insert(investmentAssets).values(
        brokerageData.holdings.map((h) => ({
          id:           createId(),
          portfolioId:  portfolio.id,
          symbol:       h.ticker,
          name:         h.name,
          quantity:     h.quantity,
          currentPrice: h.currentPrice,
          currency:     h.currency,
          assetType:    h.assetType,
        })),
      )
    }

    return portfolio
  }

  async lookup(platform: string, username: string, password: string): Promise<PortfolioLookupResult> {
    const result = await this.brokerageApi.authenticate(platform, username, password)
    return {
      portfolioName: result.portfolioName,
      currency:      result.currency,
      holdings:      result.holdings.map((h) => ({
        ticker:       h.ticker,
        name:         h.name,
        quantity:     h.quantity,
        currentPrice: h.currentPrice,
        currency:     h.currency,
        assetType:    h.assetType,
      })),
    }
  }

  async refreshPrices(portfolioId: string): Promise<Asset[]> {
    if (!this.finnhubKey) throw new Error('FINNHUB_API_KEY not set — cannot refresh prices.')
    this.authService.requireUserId()
    const rows = await db.select().from(investmentAssets).where(eq(investmentAssets.portfolioId, portfolioId))
    if (rows.length === 0) return []

    const key = this.finnhubKey
    const updated = await Promise.all(
      rows.map(async (row) => {
        try {
          const res = await fetch(
            `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(row.symbol)}&token=${key}`,
          )
          if (!res.ok) return row
          const data = await res.json() as { c: number }
          const price = data.c
          if (!price || price <= 0) return row
          await db
            .update(investmentAssets)
            .set({ currentPrice: price, updatedAt: new Date() })
            .where(eq(investmentAssets.id, row.id))
          return { ...row, currentPrice: price }
        } catch {
          return row
        }
      }),
    )

    // Refresh portfolio total value
    const total = updated.reduce((s, a) => s + a.quantity * a.currentPrice, 0)
    await db.update(portfolios).set({ totalValue: total }).where(eq(portfolios.id, portfolioId))

    return updated.map(toAsset)
  }

  async connectWallet(address: string, chain: string): Promise<Portfolio> {
    if (!isAddress(address)) {
      throw new Error(`Invalid EVM wallet address: ${address}`)
    }
    const userId     = this.authService.requireUserId()
    const masked     = `${address.slice(0, 6)}…${address.slice(-4)}`
    const chainLabel = chain.charAt(0).toUpperCase() + chain.slice(1)

    const portfolio = await this._insertPortfolio(
      userId,
      `${chainLabel} Wallet (${masked})`,
      'Web3',
      'crypto',
      0,
      chain.toLowerCase() === 'bitcoin' ? 'BTC' : 'ETH',
    )

    await db.insert(deWallets).values({
      id:          createId(),
      address,
      chain,
      balance:     0,
      currency:    chain.toLowerCase() === 'bitcoin' ? 'BTC' : 'ETH',
      portfolioId: portfolio.id,
    })

    return portfolio
  }
}
