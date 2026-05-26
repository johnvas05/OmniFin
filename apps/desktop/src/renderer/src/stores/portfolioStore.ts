import { create } from 'zustand'
import type { Portfolio, Asset } from '@shared/schema'

interface PortfolioState {
  portfolios:          Portfolio[]
  assets:              Asset[]
  selectedPortfolioId: string | null
  isLoading:           boolean
  setPortfolios:       (portfolios: Portfolio[]) => void
  addPortfolio:        (portfolio: Portfolio) => void
  setAssets:           (assets: Asset[]) => void
  selectPortfolio:     (id: string | null) => void
  setLoading:          (loading: boolean) => void
}

export const usePortfolioStore = create<PortfolioState>((set) => ({
  portfolios:          [],
  assets:              [],
  selectedPortfolioId: null,
  isLoading:           false,
  setPortfolios:       (portfolios)          => set({ portfolios }),
  addPortfolio:        (portfolio)           => set((s) => ({ portfolios: [...s.portfolios, portfolio] })),
  setAssets:           (assets)              => set({ assets }),
  selectPortfolio:     (selectedPortfolioId) => set({ selectedPortfolioId }),
  setLoading:          (isLoading)           => set({ isLoading }),
}))
