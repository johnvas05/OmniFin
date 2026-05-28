import { eq } from 'drizzle-orm'
import { isAddress } from 'viem'
import { createId } from '@paralleldrive/cuid2'
import { db } from '../database'
import { portfolios, investmentAssets } from '../../shared/schema/portfolio'
import { deWallets } from '../../shared/schema/wallet'
import type { Portfolio, Asset, ConnectPortfolioInput } from '../../shared/schema'
import type { AuthService } from './auth'

export interface PortfolioService {
  list(): Promise<Portfolio[]>
  connect(input: ConnectPortfolioInput): Promise<Portfolio>
  delete(portfolioId: string): Promise<void>
  getAssets(portfolioId: string): Promise<Asset[]>
  connectWallet(address: string, chain: string): Promise<Portfolio>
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
  constructor(private authService: AuthService) {}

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

  async delete(portfolioId: string): Promise<void> {
    await db.delete(investmentAssets).where(eq(investmentAssets.portfolioId, portfolioId))
    await db.delete(deWallets).where(eq(deWallets.portfolioId, portfolioId))
    await db.delete(portfolios).where(eq(portfolios.id, portfolioId))
  }

  async connect(input: ConnectPortfolioInput): Promise<Portfolio> {
    const userId = this.authService.requireUserId()
    const id = createId()
    await db.insert(portfolios).values({
      id,
      userId,
      name:       input.name,
      platform:   input.platform,
      type:       input.type,
      totalValue: 0,
      currency:   'EUR',
    })
    return { id, name: input.name, platform: input.platform, type: input.type, totalValue: 0, currency: 'EUR' }
  }

  async connectWallet(address: string, chain: string): Promise<Portfolio> {
    if (!isAddress(address)) {
      throw new Error(`Invalid EVM wallet address: ${address}`)
    }
    const masked     = `${address.slice(0, 6)}…${address.slice(-4)}`
    const chainLabel = chain.charAt(0).toUpperCase() + chain.slice(1)

    const portfolio = await this.connect({
      name:     `${chainLabel} Wallet (${masked})`,
      platform: 'Web3',
      type:     'crypto',
    })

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
