import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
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

function AssetCard({ asset, onDelete, onOpen }: { asset: NonLiquidAsset; onDelete: (id: string) => void; onOpen: (id: string) => void }) {
  const icon    = CATEGORY_ICONS[asset.category] ?? '📦'
  const gainLoss =
    asset.purchasePrice != null && asset.purchasePrice > 0
      ? ((asset.estimatedValue - asset.purchasePrice) / asset.purchasePrice) * 100
      : null

  const chars = asset.characteristics as Record<string, unknown> | undefined

  return (
    <div
      onClick={() => onOpen(asset.id)}
      style={{
        background: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: '0.625rem',
        padding: '1.25rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        cursor: 'pointer',
        transition: 'border-color 0.15s',
      }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-accent)' }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border)' }}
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
            onClick={(e) => { e.stopPropagation(); onDelete(asset.id) }}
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
        {chars && asset.category === 'Vehicle' && (
          <>
            {chars.make  && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ fontSize: '0.78rem', color: 'var(--color-muted)' }}>Make</span><span style={{ fontSize: '0.8rem', color: 'var(--color-text)' }}>{String(chars.make)}</span></div>}
            {chars.model && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ fontSize: '0.78rem', color: 'var(--color-muted)' }}>Model</span><span style={{ fontSize: '0.8rem', color: 'var(--color-text)' }}>{String(chars.model)}</span></div>}
            {chars.year  && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ fontSize: '0.78rem', color: 'var(--color-muted)' }}>Year</span><span style={{ fontSize: '0.8rem', color: 'var(--color-text)' }}>{String(chars.year)}</span></div>}
          </>
        )}
        {chars && asset.category === 'Real Estate' && (
          <>
            {chars.location && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ fontSize: '0.78rem', color: 'var(--color-muted)' }}>Location</span><span style={{ fontSize: '0.8rem', color: 'var(--color-text)' }}>{String(chars.location)}</span></div>}
            {chars.area     && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ fontSize: '0.78rem', color: 'var(--color-muted)' }}>Area</span><span style={{ fontSize: '0.8rem', color: 'var(--color-text)' }}>{String(chars.area)} m²</span></div>}
          </>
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
  // Vehicle
  make:     string
  model:    string
  year:     string
  vin:      string
  // Real Estate
  location: string
  area:     string
}

const EMPTY_FORM: AddForm = {
  name: '', category: '', estimatedValue: '', purchasePrice: '', purchaseDate: '',
  make: '', model: '', year: '', vin: '', location: '', area: '',
}

type ReviewRow = { label: string; value: string }

function buildReviewRows(form: AddForm): ReviewRow[] {
  const rows: ReviewRow[] = [
    { label: 'Name',            value: form.name },
    { label: 'Category',        value: form.category },
    { label: 'Estimated value', value: `€ ${parseFloat(form.estimatedValue).toLocaleString('el-GR')}` },
  ]
  if (form.purchasePrice) rows.push({ label: 'Purchase price', value: `€ ${parseFloat(form.purchasePrice).toLocaleString('el-GR')}` })
  if (form.purchaseDate)  rows.push({ label: 'Purchase date',  value: new Date(form.purchaseDate).toLocaleDateString('el-GR') })
  if (form.category === 'Vehicle') {
    if (form.make)  rows.push({ label: 'Make',  value: form.make })
    if (form.model) rows.push({ label: 'Model', value: form.model })
    if (form.year)  rows.push({ label: 'Year',  value: form.year })
  }
  if (form.category === 'Real Estate') {
    if (form.location) rows.push({ label: 'Location', value: form.location })
    if (form.area)     rows.push({ label: 'Area',     value: `${form.area} m²` })
  }
  return rows
}

function buildInput(form: AddForm): AddAssetInput {
  const characteristics: Record<string, unknown> = {}
  if (form.category === 'Vehicle') {
    if (form.make)  characteristics.make  = form.make
    if (form.model) characteristics.model = form.model
    if (form.year)  characteristics.year  = parseInt(form.year, 10)
    if (form.vin)   characteristics.vin   = form.vin.trim().toUpperCase()
  }
  if (form.category === 'Real Estate') {
    if (form.location) characteristics.location = form.location
    if (form.area)     characteristics.area      = parseFloat(form.area)
  }
  return {
    name:           form.name.trim(),
    category:       form.category,
    estimatedValue: parseFloat(form.estimatedValue),
    purchasePrice:  form.purchasePrice ? parseFloat(form.purchasePrice) : undefined,
    purchaseDate:   form.purchaseDate  ? new Date(form.purchaseDate)    : undefined,
    characteristics: Object.keys(characteristics).length > 0 ? characteristics : undefined,
  }
}

// ── Vehicle fields with VIN autofill ──────────────────────────────────────

function VehicleFields({
  form, setForm, errors,
}: {
  form: AddForm
  setForm: React.Dispatch<React.SetStateAction<AddForm>>
  errors: Partial<Record<keyof AddForm, string>>
}) {
  const [vinLoading, setVinLoading] = React.useState(false)
  const [vinError,   setVinError]   = React.useState<string | null>(null)

  async function handleVinLookup() {
    const vin = form.vin.trim().toUpperCase()
    if (vin.length !== 17) { setVinError('VIN must be exactly 17 characters'); return }
    setVinLoading(true)
    setVinError(null)
    try {
      const info = await window.api['asset:vinLookup'](vin)
      if (!info) { setVinError('Vehicle not found in NHTSA database'); return }
      setForm((f) => ({
        ...f,
        make:  info.make,
        model: info.model,
        year:  String(info.year),
        name:  f.name || `${info.year} ${info.make} ${info.model}`,
      }))
    } catch {
      setVinError('VIN lookup failed — fill in details manually')
    } finally {
      setVinLoading(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '0.75rem', background: 'var(--color-bg)', borderRadius: '0.5rem', border: '1px solid var(--color-border)' }}>
      <p style={{ fontSize: '0.78rem', color: 'var(--color-muted)', fontWeight: 600, marginBottom: '0.1rem' }}>Vehicle details (optional)</p>

      {/* VIN autofill */}
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
        <div style={{ flex: 1 }}>
          <Input
            label="VIN (auto-fill make/model/year)"
            value={form.vin}
            onChange={(e) => { setForm((f) => ({ ...f, vin: e.target.value })); setVinError(null) }}
            placeholder="17-character VIN"
          />
        </div>
        <Button size="sm" variant="ghost" onClick={handleVinLookup} loading={vinLoading} style={{ marginBottom: '0.1rem' }}>
          Look up
        </Button>
      </div>
      {vinError && <span style={{ fontSize: '0.78rem', color: 'var(--color-danger)' }}>{vinError}</span>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
        <Input label="Make" value={form.make} onChange={(e) => setForm((f) => ({ ...f, make: e.target.value }))} placeholder="e.g. Toyota" error={errors.make} />
        <Input label="Model" value={form.model} onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))} placeholder="e.g. Corolla" error={errors.model} />
      </div>
      <Input label="Year" type="number" min="1900" max={String(new Date().getFullYear() + 1)} value={form.year} onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))} placeholder="e.g. 2020" error={errors.year} />
    </div>
  )
}

interface AddAssetModalProps {
  open:        boolean
  onClose:     () => void
  onAdded:     (priceCheck: PriceComparison, assetId: string, form: AddForm) => void
  add:         (input: AddAssetInput) => Promise<{ asset: NonLiquidAsset; priceCheck: PriceComparison }>
  initialForm?: AddForm
}

function AddAssetModal({ open, onClose, onAdded, add, initialForm }: AddAssetModalProps) {
  const [form, setForm]       = useState<AddForm>(initialForm ?? EMPTY_FORM)
  const [errors, setErrors]   = useState<Partial<Record<keyof AddForm, string>>>({})
  const [step, setStep]       = useState<'form' | 'review'>('form')
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setForm(initialForm ?? EMPTY_FORM)
      setErrors({})
      setStep('form')
      setLoading(false)
      setError(null)
    }
  }, [open])

  function handleClose() { onClose() }

  function validate(): boolean {
    const errs: Partial<Record<keyof AddForm, string>> = {}
    if (!form.name.trim()) errs.name = 'Name is required'
    if (!form.category)    errs.category = 'Category is required'
    if (!form.estimatedValue || isNaN(parseFloat(form.estimatedValue)) || parseFloat(form.estimatedValue) <= 0)
      errs.estimatedValue = 'Enter a valid positive value'
    if (form.purchasePrice !== '' && (isNaN(parseFloat(form.purchasePrice)) || parseFloat(form.purchasePrice) < 0))
      errs.purchasePrice = 'Enter a valid amount'
    if (form.category === 'Vehicle' && form.year && (isNaN(parseInt(form.year)) || parseInt(form.year) < 1900 || parseInt(form.year) > new Date().getFullYear() + 1))
      errs.year = 'Enter a valid year'
    if (form.category === 'Real Estate' && form.area && (isNaN(parseFloat(form.area)) || parseFloat(form.area) <= 0))
      errs.area = 'Enter a valid area in m²'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function handleConfirm() {
    setLoading(true)
    setError(null)
    try {
      const input = buildInput(form)
      const { asset, priceCheck } = await add(input)
      onAdded(priceCheck, asset.id, form)
      handleClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add asset')
    } finally {
      setLoading(false)
    }
  }

  const reviewRows = step === 'review' ? buildReviewRows(form) : []

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={step === 'form' ? 'Add Non-Liquid Asset' : 'Confirm Asset Details'}
      width={480}
    >
      {step === 'form' ? (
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
            onChange={(v) => setForm((f) => ({ ...f, category: v, make: '', model: '', year: '', location: '', area: '' }))}
            options={CATEGORIES}
            placeholder="Select a category…"
            error={errors.category}
          />

          {/* Vehicle-specific fields */}
          {form.category === 'Vehicle' && (
            <VehicleFields form={form} setForm={setForm} errors={errors} />
          )}

          {/* Real Estate-specific fields */}
          {form.category === 'Real Estate' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '0.75rem', background: 'var(--color-bg)', borderRadius: '0.5rem', border: '1px solid var(--color-border)' }}>
              <p style={{ fontSize: '0.78rem', color: 'var(--color-muted)', fontWeight: 600, marginBottom: '0.25rem' }}>Property details (optional)</p>
              <Input label="Location" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} placeholder="e.g. Athens, Kolonaki" error={errors.location} />
              <Input label="Area (m²)" type="number" min="0" step="1" value={form.area} onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))} placeholder="e.g. 85" error={errors.area} />
            </div>
          )}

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
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={handleClose}>Cancel</Button>
            <Button variant="primary" onClick={() => { if (validate()) setStep('review') }}>Review →</Button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)' }}>
            Please review the details below before saving.
          </p>
          <div
            style={{
              background: 'var(--color-bg)',
              border: '1px solid var(--color-border)',
              borderRadius: '0.5rem',
              overflow: 'hidden',
            }}
          >
            {reviewRows.map((row, i) => (
              <div
                key={row.label}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.6rem 1rem',
                  borderBottom: i < reviewRows.length - 1 ? '1px solid var(--color-border)' : 'none',
                }}
              >
                <span style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>{row.label}</span>
                <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text)' }}>{row.value}</span>
              </div>
            ))}
          </div>
          {error && <p style={{ fontSize: '0.8rem', color: 'var(--color-danger)' }}>{error}</p>}
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setStep('form')} disabled={loading}>← Back</Button>
            <Button variant="primary" onClick={handleConfirm} loading={loading}>Confirm & Save</Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

// ── Price Warning Modal ────────────────────────────────────────────────────

interface PriceWarningModalProps {
  open:       boolean
  onClose:    () => void
  onAdjust:   () => void
  comparison: PriceComparison | null
}

function PriceWarningModal({ open, onClose, onAdjust, comparison }: PriceWarningModalProps) {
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
          Your asset has been saved with your estimated value. You can adjust the estimate below
          or keep it as entered.
        </p>
        {comparison.marketUrl && (
          <a
            href={comparison.marketUrl}
            target="_blank"
            rel="noreferrer"
            style={{ fontSize: '0.8rem', color: 'var(--color-accent)', textDecoration: 'none' }}
            onClick={(e) => { e.preventDefault(); window.open(comparison.marketUrl!, '_blank') }}
          >
            View comparable listings on AutoScout24 →
          </a>
        )}
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Button variant="ghost" onClick={onAdjust} style={{ flex: 1 }}>Adjust my estimate</Button>
          <Button variant="primary" onClick={onClose} style={{ flex: 1 }}>Got it</Button>
        </div>
      </div>
    </Modal>
  )
}

// ── Main page ──────────────────────────────────────────────────────────────

export default function Assets(): React.JSX.Element {
  const { assets, isLoading, add, deleteAsset } = useAssets()
  const navigate = useNavigate()
  const [showAddForm, setShowAddForm]       = useState(false)
  const [prefillForm, setPrefillForm]       = useState<AddForm | undefined>(undefined)
  const [priceWarning, setPriceWarning]     = useState<PriceComparison | null>(null)
  const [lastAddedId, setLastAddedId]       = useState<string | null>(null)
  const [lastAddedForm, setLastAddedForm]   = useState<AddForm | null>(null)

  const totalValue     = assets.reduce((sum, a) => sum + a.estimatedValue, 0)
  const withPurchase   = assets.filter((a) => a.purchasePrice != null && a.purchasePrice > 0)
  const totalPurchase  = withPurchase.reduce((s, a) => s + (a.purchasePrice ?? 0), 0)
  const totalEstimated = withPurchase.reduce((s, a) => s + a.estimatedValue, 0)
  const overallGain    = totalEstimated - totalPurchase
  const overallGainPct = totalPurchase > 0 ? (overallGain / totalPurchase) * 100 : null

  function handleAdded(priceCheck: PriceComparison, assetId: string, form: AddForm) {
    setLastAddedId(assetId)
    setLastAddedForm(form)
    if (priceCheck.isOutOfRange) setPriceWarning(priceCheck)
  }

  async function handleAdjustEstimate() {
    if (lastAddedId) {
      await deleteAsset(lastAddedId)
      setLastAddedId(null)
    }
    setPriceWarning(null)
    setPrefillForm(lastAddedForm ?? undefined)
    setShowAddForm(true)
  }

  function handleOpenAdd() {
    setPrefillForm(undefined)
    setShowAddForm(true)
  }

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
        <Button variant="primary" onClick={handleOpenAdd}>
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
          <Button variant="primary" onClick={handleOpenAdd}>Add Asset</Button>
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
              <AssetCard key={a.id} asset={a} onDelete={deleteAsset} onOpen={(id) => navigate(`/assets/${id}`)} />
            ))}
          </div>
        </>
      )}

      {/* ── Add Asset Modal ── */}
      <AddAssetModal
        open={showAddForm}
        onClose={() => setShowAddForm(false)}
        onAdded={handleAdded}
        add={add}
        initialForm={prefillForm}
      />

      {/* ── Price Warning Modal ── */}
      <PriceWarningModal
        open={priceWarning !== null}
        onClose={() => setPriceWarning(null)}
        onAdjust={handleAdjustEstimate}
        comparison={priceWarning}
      />
    </div>
  )
}
