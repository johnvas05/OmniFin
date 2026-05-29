import { useEffect } from 'react'
import { useAssetStore } from '../stores/assetStore'
import type { AddAssetInput, UpdateAssetInput, NonLiquidAsset, PriceComparison } from '@shared/schema'

function convertDates(a: NonLiquidAsset): NonLiquidAsset {
  return {
    ...a,
    purchaseDate: a.purchaseDate
      ? new Date(a.purchaseDate as unknown as string)
      : undefined,
  }
}

export function useAssets() {
  const { assets, setAssets, addAsset, isLoading, setLoading } = useAssetStore()

  useEffect(() => {
    setLoading(true)
    window.api['asset:list']()
      .then((list) => setAssets(list.map(convertDates)))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [setAssets, setLoading])

  async function add(input: AddAssetInput): Promise<{ asset: NonLiquidAsset; priceCheck: PriceComparison }> {
    const created = await window.api['asset:add'](input)
    const converted = convertDates(created)
    addAsset(converted)
    const priceCheck = await window.api['asset:priceCheck']({ assetId: created.id })
    return { asset: converted, priceCheck }
  }

  async function getAsset(assetId: string): Promise<NonLiquidAsset | null> {
    const a = await window.api['asset:get'](assetId)
    return a ? convertDates(a) : null
  }

  async function updateEstimate(assetId: string, input: UpdateAssetInput): Promise<NonLiquidAsset> {
    const updated = await window.api['asset:update'](assetId, input)
    const converted = convertDates(updated)
    setAssets((prev) => prev.map((a) => a.id === assetId ? converted : a))
    return converted
  }

  async function deleteAsset(assetId: string): Promise<void> {
    await window.api['asset:delete'](assetId)
    const list = await window.api['asset:list']()
    setAssets(list.map(convertDates))
  }

  return { assets, isLoading, add, getAsset, updateEstimate, deleteAsset }
}
