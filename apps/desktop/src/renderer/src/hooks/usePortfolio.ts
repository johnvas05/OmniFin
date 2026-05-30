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

  const connect = async (input: ConnectPortfolioInput) => {
    const portfolio = await window.api['portfolio:connect'](input)
    addPortfolio(portfolio)
    return portfolio
  }

  const lookup = (platform: string, username: string, password: string) =>
    window.api['portfolio:lookup'](platform, username, password)

  const connectWallet = async (address: string, chain: string): Promise<void> => {
    const portfolio = await window.api['portfolio:connectWallet'](address, chain)
    addPortfolio(portfolio)
  }

  const deletePortfolio = async (portfolioId: string): Promise<void> => {
    await window.api['portfolio:delete'](portfolioId)
    const ps = await window.api['portfolio:list']()
    setPortfolios(ps)
    if (selectedPortfolioId === portfolioId) {
      selectPortfolio(ps[0]?.id ?? null)
      setAssets(ps.length > 0 ? await window.api['portfolio:assets'](ps[0]!.id) : [])
    }
  }

  const refreshPrices = async (portfolioId: string): Promise<void> => {
    const updated = await window.api['portfolio:refreshPrices'](portfolioId)
    setAssets(updated)
    const ps = await window.api['portfolio:list']()
    setPortfolios(ps)
  }

  return { portfolios, assets, selectedPortfolioId, isLoading, loadAssets, connect, lookup, connectWallet, deletePortfolio, refreshPrices }
}
