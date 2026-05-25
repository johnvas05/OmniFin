import { useEffect } from 'react'
import { usePortfolioStore } from '../stores/portfolioStore'

export function usePortfolio() {
  const { portfolios, setPortfolios, assets, setAssets, selectedPortfolioId, selectPortfolio, isLoading, setLoading } =
    usePortfolioStore()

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

  return { portfolios, assets, selectedPortfolioId, isLoading, loadAssets }
}
