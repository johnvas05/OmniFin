import React, { useState } from 'react'
import { useAssets } from '../hooks/useAssets'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import Modal from '../components/ui/Modal'
import Input from '../components/ui/Input'
import Select from '../components/ui/Select'
import Spinner from '../components/ui/Spinner'
import type { AddAssetInput, NonLiquidAsset, PriceComparison } from '@shared/schema'

// ── Constants ──────────────────────────────────────────────────────────────

const CATEGORIES = [
  { value: 'Vehicle',     label: 'Vehicle' },
  { value: 'Real Estate', label: 'Real Estate' },
  { value: 'Jewelry',     label: 'Jewelry' },
  { value: 'Art',         label: 'Art' },
  { value: 'Electronics', label: 'Electronics' },
  { value: 'Other',       label: 'Other' },
]

const CATEGORY_ICONS: Record<string, string> = {
  'Vehicle':     '🚗',
  'Real Estate': '🏠',
  'Jewelry':     '💎',
  'Art':         '🎨',
  'Electronics': '💻',
  'Other':       '📦',
}

// ── Helpers ────────────────────────────────────────────────────────────────

function fmt(amount: number, currency = 'EUR'): string {
  return new Intl.NumberFormat('el-GR', { style: 'currency', currency }).format(amount)
}

// ── Asset Card ─────────────────────────────────────────────────────────────

function AssetCard({ asset, onDelete }: { asset: NonLiquidAsset; onDelete: (id: string) => void }) {
  const icon    = CATEGORY_ICONS[asset.category] ?? '📦'
  const gainLoss =
    asset.purchasePrice != null && asset.purchasePrice > 0
      ? ((asset.estimatedValue - asset.purchasePrice) / asset.purchasePrice) * 100
      : null

  return (
    <div
      style={{
        background: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: '0.625rem',
        padding: '1.25rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <span style={{ fontSize: '1.5rem' }}>{icon}</span>
          <div>
            <Badge variant="neutral" style={{ marginBottom: '0.3rem' }}>{asset.category}</Badge>
            <p style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--color-text)' }}>{asset.name}</p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          {gainLoss != null && (
            <Badge variant={gainLoss >= 0 ? 'positive' : 'negative'}>
              {gainLoss >= 0 ? '+' : ''}{gainLoss.toFixed(1)}%
            </Badge>
          )}
          <button
            onClick={() => onDelete(asset.id)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted)', fontSize: '0.7rem', padding: '0.15rem 0.3rem', lineHeight: 1 }}
          >
            ✕
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.78rem', color: 'var(--color-muted)' }}>Estimated value</span>
          <span style={{ fontWeight: 700, color: 'var(--color-accent)', fontSize: '1rem' }}>
            {fmt(asset.estimatedValue)}
          </span>
        </div>
        {asset.purchasePrice != null && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--color-muted)' }}>Purchase price</span>
            <span style={{ fontSize: '0.875rem', color: 'var(--color-text)' }}>{fmt(asset.purchasePrice)}</span>
          </div>
        )}
        {asset.purchaseDate && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--color-muted)' }}>Purchased</span>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>
              {new Date(asset.purchaseDate as unknown as string).toLocaleDateString('el-GR')}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Add Asset Modal ────────────────────────────────────────────────────────

interface AddForm {
  name:           string
  category:       string
  estimatedValue: string
  purchasePrice:  string
  purchaseDate:   string
}

const EMPTY_FORM: AddForm = {
  name: '', category: '', estimatedValue: '', purchasePrice: '', purchaseDate: '',
}

interface AddAssetModalProps {
  open:    boolean
  onClose: () => void
  onAdded: (priceCheck: PriceComparison) => void
  add:     (input: AddAssetInput) => Promise<{ asset: NonLiquidAsset; priceCheck: PriceComparison }>
}

function AddAssetModal({ open, onClose, onAdded, add }: AddAssetModalProps) {
  const [form, setForm]       = useState<AddForm>(EMPTY_FORM)
  const [errors, setErrors]   = useState<Partial<AddForm>>({})
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState<string | null>(null)

  function reset() {
    setForm(EMPTY_FORM); setErrors({}); setLoading(false); setError(null)
  }
  function handleClose() { reset(); onClose() }

  function validate(): boolean {
    const errs: Partial<AddForm> = {}
    if (!form.name.trim()) errs.name = 'Name is required'
    if (!form.category)    errs.category = 'Category is required'
    if (!form.estimatedValue || isNaN(parseFloat(form.estimatedValue)) || parseFloat(form.estimatedValue) <= 0)
      errs.estimatedValue = 'Enter a valid positive value'
    if (form.purchasePrice !== '' && (isNaN(parseFloat(form.purchasePrice)) || parseFloat(form.purchasePrice) < 0))
      errs.purchasePrice = 'Enter a valid amount'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function handleSubmit() {
    if (!validate()) return
    setLoading(true)
    setError(null)
    try {
      const input: AddAssetInput = {
        name:           form.name.trim(),
        category:       form.category,
        estimatedValue: parseFloat(form.estimatedValue),
        purchasePrice:  form.purchasePrice ? parseFloat(form.purchasePrice) : undefined,
        purchaseDate:   form.purchaseDate  ? new Date(form.purchaseDate)    : undefined,
      }
      const { priceCheck } = await add(input)
      handleClose()
      onAdded(priceCheck)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add asset')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onClose={handleClose} title="Add Non-Liquid Asset" width={480}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <Input
          label="Asset name"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder="e.g. Toyota Corolla 2020"
          error={errors.name}
        />
        <Select
          label="Category"
          value={form.category}
          onChange={(v) => setForm((f) => ({ ...f, category: v }))}
          options={CATEGORIES}
          placeholder="Select a category…"
          error={errors.category}
        />
        <Input
          label="Estimated current value (€)"
          type="number"
          min="0"
          step="100"
          value={form.estimatedValue}
          onChange={(e) => setForm((f) => ({ ...f, estimatedValue: e.target.value }))}
          placeholder="e.g. 12500"
          error={errors.estimatedValue}
        />
        <Input
          label="Purchase price (€) — optional"
          type="number"
          min="0"
          step="100"
          value={form.purchasePrice}
          onChange={(e) => setForm((f) => ({ ...f, purchasePrice: e.target.value }))}
          placeholder="e.g. 18000"
          error={errors.purchasePrice}
        />
        <Input
          label="Purchase date — optional"
          type="date"
          value={form.purchaseDate}
          onChange={(e) => setForm((f) => ({ ...f, purchaseDate: e.target.value }))}
        />
        {error && <p style={{ fontSize: '0.8rem', color: 'var(--color-danger)' }}>{error}</p>}
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
          <Button variant="ghost" onClick={handleClose} disabled={loading}>Cancel</Button>
          <Button variant="primary" onClick={handleSubmit} loading={loading}>Add Asset</Button>
        </div>
      </div>
    </Modal>
  )
}

// ── Price Warning Modal ────────────────────────────────────────────────────

interface PriceWarningModalProps {
  open:       boolean
  onClose:    () => void
  comparison: PriceComparison | null
}

function PriceWarningModal({ open, onClose, comparison }: PriceWarningModalProps) {
  if (!comparison) return null
  const { currentPrice, suggestedPrice, deltaPercent } = comparison
  const isHigher = suggestedPrice > currentPrice

  return (
    <Modal open={open} onClose={onClose} title="⚠️ Market Price Deviation Detected" width={440}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <p style={{ fontSize: '0.875rem', color: 'var(--color-text)', lineHeight: 1.6 }}>
          The estimated value you entered deviates significantly from comparable market values
          for similar assets in this category.
        </p>
        <div
          style={{
            background: 'var(--color-bg)',
            border: '1px solid var(--color-border)',
            borderRadius: '0.5rem',
            padding: '1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>Your estimate</span>
            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text)' }}>
              {fmt(currentPrice)}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>Market average</span>
            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text)' }}>
              {fmt(suggestedPrice)}
            </span>
          </div>
          <div
            style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              borderTop: '1px solid var(--color-border)', paddingTop: '0.5rem',
            }}
          >
            <span style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>Deviation</span>
            <Badge variant={isHigher ? 'positive' : 'negative'}>
              {isHigher ? '+' : ''}{deltaPercent.toFixed(1)}%
            </Badge>
          </div>
        </div>
        <p style={{ fontSize: '0.8rem', color: 'var(--color-muted)', lineHeight: 1.5 }}>
          Your asset has been saved with your estimated value. You can edit it at any time if you
          wish to update the estimate.
        </p>
        <Button variant="primary" onClick={onClose} style={{ width: '100%' }}>Got it</Button>
      </div>
    </Modal>
  )
}

// ── Main page ──────────────────────────────────────────────────────────────

export default function Assets(): React.JSX.Element {
  const { assets, isLoading, add, deleteAsset } = useAssets()
  const [showAddForm, setShowAddForm]     = useState(false)
  const [priceWarning, setPriceWarning]   = useState<PriceComparison | null>(null)

  const totalValue     = assets.reduce((sum, a) => sum + a.estimatedValue, 0)
  const withPurchase   = assets.filter((a) => a.purchasePrice != null && a.purchasePrice > 0)
  const totalPurchase  = withPurchase.reduce((s, a) => s + (a.purchasePrice ?? 0), 0)
  const totalEstimated = withPurchase.reduce((s, a) => s + a.estimatedValue, 0)
  const overallGain    = totalEstimated - totalPurchase
  const overallGainPct = totalPurchase > 0 ? (overallGain / totalPurchase) * 100 : null

  if (isLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '4rem' }}>
        <Spinner size={32} />
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontWeight: 700, fontSize: '1.4rem', color: 'var(--color-text)' }}>
            Non-Liquid Assets
          </h1>
          {assets.length > 0 && (
            <p style={{ color: 'var(--color-muted)', fontSize: '0.875rem', marginTop: '0.2rem' }}>
              Total estimated value:{' '}
              <strong style={{ color: 'var(--color-accent)' }}>{fmt(totalValue)}</strong>
            </p>
          )}
        </div>
        <Button variant="primary" onClick={() => setShowAddForm(true)}>
          + Add Asset
        </Button>
      </div>

      {assets.length === 0 ? (

        /* ── Empty state ── */
        <div style={{ textAlign: 'center', padding: '4rem 2rem', color: 'var(--color-muted)' }}>
          <p style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>🏠</p>
          <p style={{ fontWeight: 600, fontSize: '1rem', marginBottom: '0.4rem', color: 'var(--color-text)' }}>
            No assets tracked
          </p>
          <p style={{ fontSize: '0.875rem', marginBottom: '1.5rem' }}>
            Track real estate, vehicles, jewelry, art, and other non-liquid assets
          </p>
          <Button variant="primary" onClick={() => setShowAddForm(true)}>Add Asset</Button>
        </div>

      ) : (
        <>
          {/* ── Summary cards ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            <Card>
              <p style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginBottom: '0.3rem' }}>
                Total Assets
              </p>
              <p style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text)' }}>
                {assets.length}
              </p>
            </Card>
            <Card>
              <p style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginBottom: '0.3rem' }}>
                Estimated Value
              </p>
              <p style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-accent)' }}>
                {fmt(totalValue)}
              </p>
            </Card>
            {overallGainPct !== null && withPurchase.length > 0 && (
              <Card>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginBottom: '0.3rem' }}>
                  Overall Gain / Loss
                </p>
                <p
                  style={{
                    fontSize: '1.5rem', fontWeight: 700,
                    color: overallGain >= 0 ? 'var(--color-positive)' : 'var(--color-negative)',
                  }}
                >
                  {overallGain >= 0 ? '+' : ''}{fmt(overallGain)}
                </p>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.1rem' }}>
                  {overallGainPct >= 0 ? '+' : ''}{overallGainPct.toFixed(1)}% from purchase
                </p>
              </Card>
            )}
          </div>

          {/* ── Asset grid ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
            {assets.map((a) => (
              <AssetCard key={a.id} asset={a} onDelete={deleteAsset} />
            ))}
          </div>
        </>
      )}

      {/* ── Add Asset Modal ── */}
      <AddAssetModal
        open={showAddForm}
        onClose={() => setShowAddForm(false)}
        onAdded={(pc) => { if (pc.isOutOfRange) setPriceWarning(pc) }}
        add={add}
      />

      {/* ── Price Warning Modal ── */}
      <PriceWarningModal
        open={priceWarning !== null}
        onClose={() => setPriceWarning(null)}
        comparison={priceWarning}
      />
    </div>
  )
}
