import { useEffect } from 'react'
import { usePortfolioStore } from '../stores/portfolioStore'
import type { ConnectPortfolioInput } from '@shared/schema'

export function usePortfolio() {
  const {
    portfolios, setPortfolios, addPortfolio,
    assets, setAssets,
    selectedPortfolioId, selectPortfolio,
    isLoading, setLoading,
  } = usePortfolioStore()

  useEffect(() => {
    setLoading(true)
    window.api['portfolio:list']()
      .then((ps) => { setPortfolios(ps); setLoading(false) })
      .catch((err) => { console.error(err); setLoading(false) })
  }, [setPortfolios, setLoading])

  const loadAssets = async (portfolioId: string) => {
    selectPortfolio(portfolioId)
    const a = await window.api['portfolio:assets'](portfolioId)
    setAssets(a)
  }

  const connect = async (input: ConnectPortfolioInput): Promise<void> => {
    const portfolio = await window.api['portfolio:connect'](input)
    addPortfolio(portfolio)
  }

  const connectWallet = async (address: string, chain: string): Promise<void> => {
    const portfolio = await window.api['portfolio:connectWallet'](address, chain)
    addPortfolio(portfolio)
  }

  return { portfolios, assets, selectedPortfolioId, isLoading, loadAssets, connect, connectWallet }
}
