import { isAddress } from 'viem'
import type { Portfolio, Asset, ConnectPortfolioInput } from '../../shared/schema'

export interface PortfolioService {
  list(): Promise<Portfolio[]>
  connect(input: ConnectPortfolioInput): Promise<Portfolio>
  getAssets(portfolioId: string): Promise<Asset[]>
  connectWallet(address: string, chain: string): Promise<Portfolio>
}

export class MockPortfolioService implements PortfolioService {
  private portfolios: Portfolio[] = [
    { id: 'p1', name: 'DEGIRO Brokerage', platform: 'DEGIRO',   type: 'brokerage', totalValue: 8750.00,  currency: 'EUR' },
    { id: 'p2', name: 'Crypto Wallet',    platform: 'MetaMask', type: 'crypto',    totalValue: 2340.50,  currency: 'EUR' },
  ]

  private assets: Asset[] = [
    { id: 'a1', portfolioId: 'p1', symbol: 'VWCE', name: 'Vanguard FTSE All-World ETF', quantity: 15, currentPrice: 115.40,  currency: 'EUR', assetType: 'etf' },
    { id: 'a2', portfolioId: 'p1', symbol: 'AAPL', name: 'Apple Inc.',                  quantity: 5,  currentPrice: 197.30,  currency: 'EUR', assetType: 'stock' },
    { id: 'a3', portfolioId: 'p2', symbol: 'ETH',  name: 'Ethereum',                    quantity: 1,  currentPrice: 2340.50, currency: 'EUR', assetType: 'crypto' },
  ]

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
