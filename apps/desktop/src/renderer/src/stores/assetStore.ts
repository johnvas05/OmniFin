import { create } from 'zustand'
import type { NonLiquidAsset } from '@shared/schema'

interface AssetState {
  assets:    NonLiquidAsset[]
  isLoading: boolean
  setAssets:  (assets: NonLiquidAsset[]) => void
  addAsset:   (asset: NonLiquidAsset) => void
  setLoading: (loading: boolean) => void
}

export const useAssetStore = create<AssetState>((set) => ({
  assets:    [],
  isLoading: false,
  setAssets:  (assets)    => set({ assets }),
  addAsset:   (asset)     => set((s) => ({ assets: [...s.assets, asset] })),
  setLoading: (isLoading) => set({ isLoading }),
}))
