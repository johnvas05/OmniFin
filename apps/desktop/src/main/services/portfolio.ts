import { isAddress } from 'viem'
import type { Portfolio, Asset, ConnectPortfolioInput } from '../../shared/schema'

export interface PortfolioService {
  list(): Promise<Portfolio[]>
  connect(input: ConnectPortfolioInput): Promise<Portfolio>
  getAssets(portfolioId: string): Promise<Asset[]>
  connectWallet(address: string, chain: string): Promise<Portfolio>
}

export class MockPortfolioService implements PortfolioService {
  // Seed data lives in apps/desktop/seeds/mock-data.sql — this in-memory mock
  // starts empty; rewrite as a Database*Service to read from the `portfolios`
  // and `investment_assets` tables.
  private portfolios: Portfolio[] = []
  private assets:     Asset[]     = []

  async list(): Promise<Portfolio[]> { return this.portfolios }

  async getAssets(portfolioId: string): Promise<Asset[]> {
    return this.assets.filter((a) => a.portfolioId === portfolioId)
  }

  async connect(input: ConnectPortfolioInput): Promise<Portfolio> {
    const p: Portfolio = {
      id:         `p${Date.now()}`,
      name:       input.name,
      platform:   input.platform,
      type:       input.type,
      totalValue: 0,
      currency:   'EUR',
    }
    this.portfolios.push(p)
    return p
  }

  async connectWallet(address: string, chain: string): Promise<Portfolio> {
    if (!isAddress(address)) {
      throw new Error(`Invalid EVM wallet address: ${address}`)
    }
    const masked = `${address.slice(0, 6)}…${address.slice(-4)}`
    const chainLabel = chain.charAt(0).toUpperCase() + chain.slice(1)
    return this.connect({
      name:     `${chainLabel} Wallet (${masked})`,
      platform: 'Web3',
      type:     'crypto',
    })
  }
}
