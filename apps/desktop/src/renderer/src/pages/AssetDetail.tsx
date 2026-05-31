import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAssets } from '../hooks/useAssets'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import Spinner from '../components/ui/Spinner'
import Input from '../components/ui/Input'
import type { NonLiquidAsset, PriceComparison } from '@shared/schema'

const CATEGORY_ICONS: Record<string, string> = {
  'Vehicle':     '🚗',
  'Real Estate': '🏠',
  'Jewelry':     '💎',
  'Art':         '🎨',
  'Electronics': '💻',
  'Other':       '📦',
}

function fmt(amount: number, currency = 'EUR'): string {
  return new Intl.NumberFormat('el-GR', { style: 'currency', currency }).format(amount)
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.55rem 0', borderBottom: '1px solid var(--color-border)' }}>
      <span style={{ fontSize: '0.82rem', color: 'var(--color-muted)' }}>{label}</span>
      <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text)' }}>{value}</span>
    </div>
  )
}

export default function AssetDetail(): React.JSX.Element {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { getAsset, updateEstimate, deleteAsset } = useAssets()

  const [asset, setAsset]               = useState<NonLiquidAsset | null>(null)
  const [loading, setLoading]           = useState(true)
  const [priceCheck, setPriceCheck]     = useState<PriceComparison | null>(null)
  const [checkLoading, setCheckLoading] = useState(false)
  const [editMode, setEditMode]         = useState(false)
  const [newValue, setNewValue]         = useState('')
  const [saveLoading, setSaveLoading]   = useState(false)
  const [error, setError]               = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    getAsset(id)
      .then((a) => { setAsset(a); setLoading(false) })
      .catch(() => setLoading(false))
  }, [id])

  async function handlePriceCheck() {
    if (!asset) return
    setCheckLoading(true)
    try {
      const result = await window.api['asset:priceCheck']({ assetId: asset.id })
      setPriceCheck(result)
    } catch (err) {
      console.error(err)
    } finally {
      setCheckLoading(false)
    }
  }

  async function handleSaveEstimate() {
    if (!asset || !newValue) return
    const val = parseFloat(newValue)
    if (isNaN(val) || val <= 0) { setError('Enter a valid positive value'); return }
    setSaveLoading(true)
    setError(null)
    try {
      const updated = await updateEstimate(asset.id, { estimatedValue: val })
      setAsset(updated)
      setEditMode(false)
      setPriceCheck(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update')
    } finally {
      setSaveLoading(false)
    }
  }

  async function handleDelete() {
    if (!asset) return
    await deleteAsset(asset.id)
    navigate('/assets')
  }

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '4rem' }}><Spinner size={32} /></div>
  }

  if (!asset) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--color-muted)' }}>
        <p style={{ fontSize: '1rem' }}>Asset not found.</p>
        <Button variant="ghost" style={{ marginTop: '1rem' }} onClick={() => navigate('/assets')}>← Back</Button>
      </div>
    )
  }

  const icon     = CATEGORY_ICONS[asset.category] ?? '📦'
  const chars    = asset.characteristics as Record<string, unknown> | undefined
  const gainLoss = asset.purchasePrice && asset.purchasePrice > 0
    ? ((asset.estimatedValue - asset.purchasePrice) / asset.purchasePrice) * 100
    : null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: 680, margin: '0 auto' }}>

      {/* Back + actions */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <button
          onClick={() => navigate('/assets')}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted)', fontSize: '0.875rem', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
        >
          ← Non-Liquid Assets
        </button>
        <Button variant="ghost" size="sm" onClick={handleDelete} style={{ color: 'var(--color-negative)' }}>
          Delete
        </Button>
      </div>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <span style={{ fontSize: '2.5rem' }}>{icon}</span>
        <div>
          <Badge variant="neutral" style={{ marginBottom: '0.35rem' }}>{asset.category}</Badge>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-text)', margin: 0 }}>{asset.name}</h1>
        </div>
      </div>

      {/* Value cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem' }}>
        <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '0.625rem', padding: '1rem' }}>
          <p style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginBottom: '0.3rem' }}>Estimated Value</p>
          <p style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-accent)' }}>{fmt(asset.estimatedValue)}</p>
        </div>
        {asset.purchasePrice != null && (
          <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '0.625rem', padding: '1rem' }}>
            <p style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginBottom: '0.3rem' }}>Purchase Price</p>
            <p style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-text)' }}>{fmt(asset.purchasePrice)}</p>
          </div>
        )}
        {gainLoss != null && (
          <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '0.625rem', padding: '1rem' }}>
            <p style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginBottom: '0.3rem' }}>Gain / Loss</p>
            <p style={{ fontSize: '1.4rem', fontWeight: 700, color: gainLoss >= 0 ? 'var(--color-positive)' : 'var(--color-negative)' }}>
              {gainLoss >= 0 ? '+' : ''}{gainLoss.toFixed(1)}%
            </p>
            <p style={{ fontSize: '0.72rem', color: 'var(--color-muted)', marginTop: '0.1rem' }}>
              {fmt(asset.estimatedValue - (asset.purchasePrice ?? 0))}
            </p>
          </div>
        )}
      </div>

      {/* Details */}
      <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '0.625rem', padding: '1.25rem' }}>
        <h2 style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-text)', marginBottom: '0.75rem' }}>Details</h2>
        {asset.purchaseDate && (
          <Row label="Purchase date" value={new Date(asset.purchaseDate as unknown as string).toLocaleDateString('el-GR')} />
        )}
        {chars && asset.category === 'Vehicle' && (
          <>
            {chars.make  && <Row label="Make"  value={String(chars.make)} />}
            {chars.model && <Row label="Model" value={String(chars.model)} />}
            {chars.year  && <Row label="Year"  value={String(chars.year)} />}
          </>
        )}
        {chars && asset.category === 'Real Estate' && (
          <>
            {chars.location && <Row label="Location" value={String(chars.location)} />}
            {chars.area     && <Row label="Area"     value={`${chars.area} m²`} />}
          </>
        )}
        {!asset.purchaseDate && (!chars || Object.keys(chars).length === 0) && (
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted)' }}>No additional details recorded.</p>
        )}
      </div>

      {/* Update estimate */}
      <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '0.625rem', padding: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: editMode ? '1rem' : 0 }}>
          <h2 style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-text)' }}>Update Estimate</h2>
          {!editMode && (
            <Button variant="secondary" size="sm" onClick={() => { setNewValue(String(asset.estimatedValue)); setEditMode(true); setError(null) }}>
              Edit
            </Button>
          )}
        </div>
        {editMode && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <Input
              label="New estimated value (€)"
              type="number"
              min="0"
              step="100"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              error={error ?? undefined}
            />
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
              <Button variant="ghost" size="sm" onClick={() => setEditMode(false)} disabled={saveLoading}>Cancel</Button>
              <Button variant="primary" size="sm" onClick={handleSaveEstimate} loading={saveLoading}>Save</Button>
            </div>
          </div>
        )}
      </div>

      {/* Market price comparison */}
      <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '0.625rem', padding: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: priceCheck ? '1rem' : 0 }}>
          <div>
            <h2 style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-text)', margin: 0 }}>Market Price Comparison</h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
              Category-based market range estimate
            </p>
          </div>
          <Button variant="secondary" size="sm" loading={checkLoading} onClick={handlePriceCheck}>
            {priceCheck ? 'Re-check' : 'Run Check'}
          </Button>
        </div>

        {priceCheck && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <Row label="Your estimate"  value={fmt(priceCheck.currentPrice)} />
            <Row label="Market average" value={fmt(priceCheck.suggestedPrice)} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.55rem 0' }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--color-muted)' }}>Deviation</span>
              <Badge variant={priceCheck.isOutOfRange ? (priceCheck.deltaPercent > 0 ? 'positive' : 'negative') : 'neutral'}>
                {priceCheck.deltaPercent >= 0 ? '+' : ''}{priceCheck.deltaPercent.toFixed(1)}%
              </Badge>
            </div>
            {priceCheck.isOutOfRange && (
              <p style={{ fontSize: '0.78rem', color: 'var(--color-muted)', marginTop: '0.25rem', lineHeight: 1.5 }}>
                Your estimate deviates significantly from comparable market values. Consider updating it.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
