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
    { id: 'p2', name: 'Crypto Wallet',    platform: 'MetaMask', type: 'crypto',    totalValue: 2340.50, currency: 'EUR' },
  ]

  private assets: Asset[] = [
    { id: 'a1', portfolioId: 'p1', symbol: 'VWCE', name: 'Vanguard FTSE All-World ETF', quantity: 15, currentPrice: 115.40, currency: 'EUR', assetType: 'etf' },
    { id: 'a2', portfolioId: 'p1', symbol: 'AAPL', name: 'Apple Inc.',                  quantity: 5,  currentPrice: 197.30, currency: 'EUR', assetType: 'stock' },
    { id: 'a3', portfolioId: 'p2', symbol: 'ETH',  name: 'Ethereum',                    quantity: 1,  currentPrice: 2340.50, currency: 'EUR', assetType: 'crypto' },
  ]

  async list(): Promise<Portfolio[]> { return this.portfolios }

  async getAssets(portfolioId: string): Promise<Asset[]> {
    return this.assets.filter((a) => a.portfolioId === portfolioId)
  }

  async connect(input: ConnectPortfolioInput): Promise<Portfolio> {
    const p: Portfolio = {
      id:         `p${this.portfolios.length + 1}`,
      name:       input.name,
      platform:   input.platform,
      type:       input.type,
      totalValue: 0,
      currency:   'EUR',
    }
    this.portfolios.push(p)
    return p
  }

  async connectWallet(_address: string, chain: string): Promise<Portfolio> {
    return this.connect({ name: `${chain} Wallet`, platform: 'Web3', type: 'crypto' })
  }
}
