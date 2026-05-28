import React, { useState, useEffect } from 'react'
import { usePortfolio } from '../hooks/usePortfolio'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import Modal from '../components/ui/Modal'
import Input from '../components/ui/Input'
import Select from '../components/ui/Select'
import Spinner from '../components/ui/Spinner'
import type { ConnectPortfolioInput } from '@shared/schema'

// ── Constants ──────────────────────────────────────────────────────────────

const KNOWN_PLATFORMS = [
  'DEGIRO', 'Interactive Brokers', 'Trading 212', 'eToro',
  'Saxo Bank', 'Revolut', 'XTB', 'Fidelity', 'Other',
]

const CHAINS = [
  { value: 'ethereum', label: 'Ethereum' },
  { value: 'polygon',  label: 'Polygon' },
  { value: 'arbitrum', label: 'Arbitrum' },
  { value: 'optimism', label: 'Optimism' },
  { value: 'base',     label: 'Base' },
]

// ── Helpers ────────────────────────────────────────────────────────────────

function fmt(amount: number, currency = 'EUR'): string {
  return new Intl.NumberFormat('el-GR', { style: 'currency', currency }).format(amount)
}

function isValidEVM(address: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(address)
}

// ── Step dots ──────────────────────────────────────────────────────────────

function StepDots({ current, total }: { current: number; total: number }) {
  return (
    <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'center', marginBottom: '1.25rem' }}>
      {Array.from({ length: total }, (_, i) => (
        <div
          key={i}
          style={{
            width: i === current ? '1.5rem' : '0.5rem',
            height: '0.5rem',
            borderRadius: '9999px',
            background: i === current ? 'var(--color-accent)' : 'var(--color-border)',
            transition: 'width 0.2s',
          }}
        />
      ))}
    </div>
  )
}

// ── Review row helper ──────────────────────────────────────────────────────

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>{label}</span>
      <span style={{ fontSize: '0.875rem', color: 'var(--color-text)', fontWeight: 500 }}>{value}</span>
    </div>
  )
}

// ── Wizard ─────────────────────────────────────────────────────────────────

interface WizardForm {
  type:     'brokerage' | 'crypto' | null
  platform: string
  name:     string
  chain:    string
  address:  string
}

const EMPTY_FORM: WizardForm = { type: null, platform: '', name: '', chain: 'ethereum', address: '' }

interface ConnectWizardProps {
  open:          boolean
  onClose:       () => void
  connect:       (input: ConnectPortfolioInput) => Promise<void>
  connectWallet: (address: string, chain: string) => Promise<void>
}

function ConnectWizard({ open, onClose, connect, connectWallet }: ConnectWizardProps) {
  const [step, setStep]               = useState(0)
  const [form, setForm]               = useState<WizardForm>(EMPTY_FORM)
  const [errors, setErrors]           = useState<Partial<Record<keyof WizardForm, string>>>({})
  const [loading, setLoading]         = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [requestOpen,     setRequestOpen]     = useState(false)
  const [showRequestForm, setShowRequestForm] = useState(false)
  const [requestName,     setRequestName]     = useState('')
  const [requestSent,     setRequestSent]     = useState(false)

  function reset() {
    setStep(0); setForm(EMPTY_FORM); setErrors({})
    setLoading(false); setSubmitError(null)
    setRequestOpen(false); setShowRequestForm(false); setRequestName(''); setRequestSent(false)
  }

  function handleClose() { reset(); onClose() }

  function validateStep1(): boolean {
    const errs: Partial<Record<keyof WizardForm, string>> = {}
    if (form.type === 'brokerage') {
      if (!form.platform) errs.platform = 'Select a platform'
      if (!form.name.trim()) errs.name = 'Portfolio name is required'
    } else if (form.type === 'crypto') {
      if (!form.address.trim()) errs.address = 'Wallet address is required'
      else if (!isValidEVM(form.address.trim())) errs.address = 'Must be a valid EVM address (0x… 42 chars)'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function handleConfirm() {
    setLoading(true)
    setSubmitError(null)
    try {
      if (form.type === 'brokerage') {
        await connect({ platform: form.platform, name: form.name, type: 'brokerage' })
      } else {
        await connectWallet(form.address.trim(), form.chain)
      }
      handleClose()
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Connection failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleRequestPlatform() {
    if (!requestName.trim()) return
    try {
      await window.api['support:submit']({
        category:    'platform_request',
        subject:     `Platform Request: ${requestName}`,
        description: `Please add support for the investment platform: ${requestName}`,
      })
    } finally {
      setRequestSent(true)
    }
  }

  // ── Step 0: Type selection ────────────────────────────────────────────────

  const step0 = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <p style={{ color: 'var(--color-muted)', fontSize: '0.875rem', textAlign: 'center' }}>
        What type of portfolio would you like to connect?
      </p>
      <div style={{ display: 'flex', gap: '1rem' }}>
        {([
          { type: 'brokerage' as const, icon: '📊', label: 'Brokerage Account', desc: 'Stocks, ETFs, bonds' },
          { type: 'crypto'    as const, icon: '🔑', label: 'Crypto Wallet',      desc: 'EVM-compatible chains' },
        ]).map((opt) => (
          <button
            key={opt.type}
            onClick={() => { setForm((f) => ({ ...f, type: opt.type })); setStep(1) }}
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '1.5rem 1rem',
              background: 'var(--color-bg)',
              border: '2px solid var(--color-border)',
              borderRadius: '0.625rem',
              cursor: 'pointer',
              color: 'var(--color-text)',
              fontFamily: 'inherit',
              transition: 'border-color 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--color-accent)' }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--color-border)' }}
          >
            <span style={{ fontSize: '1.75rem' }}>{opt.icon}</span>
            <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{opt.label}</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}>{opt.desc}</span>
          </button>
        ))}
      </div>
    </div>
  )

  // ── Step 1a: Brokerage details ─────────────────────────────────────────────

  const step1Brokerage = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <Select
        label="Platform"
        value={form.platform}
        onChange={(v) => setForm((f) => ({ ...f, platform: v, name: v && v !== 'Other' ? `My ${v} Portfolio` : '' }))}
        options={KNOWN_PLATFORMS.map((p) => ({ value: p, label: p }))}
        placeholder="Select a brokerage…"
        error={errors.platform}
      />
      <Input
        label="Portfolio name"
        value={form.name}
        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
        placeholder="e.g. My DEGIRO Portfolio"
        error={errors.name}
      />

      {requestOpen ? (
        <div
          style={{
            background: 'var(--color-bg)',
            border: '1px solid var(--color-border)',
            borderRadius: '0.5rem',
            padding: '0.75rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          {requestSent ? (
            <p style={{ color: 'var(--color-positive)', fontSize: '0.8rem' }}>
              ✓ Request submitted! We'll review it shortly.
            </p>
          ) : showRequestForm ? (
            <>
              <Input
                label="Platform name"
                value={requestName}
                onChange={(e) => setRequestName(e.target.value)}
                placeholder="e.g. Vanguard"
              />
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Button size="sm" variant="primary" onClick={handleRequestPlatform} disabled={!requestName.trim()}>
                  Submit request
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setShowRequestForm(false)}>
                  ← Back
                </Button>
              </div>
            </>
          ) : (
            <>
              <p style={{ fontSize: '0.8rem', color: 'var(--color-text)', fontWeight: 600 }}>
                Platform not listed? Choose an option:
              </p>
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button
                  onClick={() => setShowRequestForm(true)}
                  style={{
                    flex: 1, padding: '0.75rem', background: 'var(--color-surface)',
                    border: '1px solid var(--color-border)', borderRadius: '0.5rem',
                    cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
                    transition: 'border-color 0.15s',
                  }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-accent)' }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border)' }}
                >
                  <div style={{ fontSize: '1rem', marginBottom: '0.25rem' }}>📬</div>
                  <div style={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--color-text)' }}>Request platform</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', marginTop: '0.15rem', lineHeight: 1.4 }}>Submit a request to add your brokerage</div>
                </button>
                <button
                  onClick={() => { setForm((f) => ({ ...f, type: 'crypto' })); setRequestOpen(false) }}
                  style={{
                    flex: 1, padding: '0.75rem', background: 'var(--color-surface)',
                    border: '1px solid var(--color-border)', borderRadius: '0.5rem',
                    cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
                    transition: 'border-color 0.15s',
                  }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-accent)' }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border)' }}
                >
                  <div style={{ fontSize: '1rem', marginBottom: '0.25rem' }}>🔑</div>
                  <div style={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--color-text)' }}>Connect wallet</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', marginTop: '0.15rem', lineHeight: 1.4 }}>Use a decentralized crypto wallet instead</div>
                </button>
              </div>
              <button
                onClick={() => setRequestOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted)', fontSize: '0.75rem', fontFamily: 'inherit', textAlign: 'left' }}
              >
                ← Cancel
              </button>
            </>
          )}
        </div>
      ) : (
        <button
          onClick={() => setRequestOpen(true)}
          style={{
            background: 'none', border: 'none',
            color: 'var(--color-accent)', fontSize: '0.8rem',
            cursor: 'pointer', textAlign: 'left', padding: 0, fontFamily: 'inherit',
          }}
        >
          Can't find your platform? Request it →
        </button>
      )}

      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={() => setStep(0)}>Back</Button>
        <Button variant="primary" onClick={() => { if (validateStep1()) setStep(2) }}>Review</Button>
      </div>
    </div>
  )

  // ── Step 1b: Crypto wallet details ─────────────────────────────────────────

  const step1Crypto = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <Select
        label="Blockchain"
        value={form.chain}
        onChange={(v) => setForm((f) => ({ ...f, chain: v }))}
        options={CHAINS}
        error={errors.chain}
      />
      <Input
        label="Wallet address"
        value={form.address}
        onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
        placeholder="0x…"
        error={errors.address}
      />
      <p style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}>
        Supports EVM-compatible wallets. Address must start with 0x and be 42 characters long.
      </p>
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={() => setStep(0)}>Back</Button>
        <Button variant="primary" onClick={() => { if (validateStep1()) setStep(2) }}>Review</Button>
      </div>
    </div>
  )

  // ── Step 2: Review & confirm ───────────────────────────────────────────────

  const chainLabel = CHAINS.find((c) => c.value === form.chain)?.label ?? form.chain

  const step2 = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div
        style={{
          background: 'var(--color-bg)',
          border: '1px solid var(--color-border)',
          borderRadius: '0.625rem',
          padding: '1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem',
        }}
      >
        <ReviewRow label="Type" value={form.type === 'brokerage' ? 'Brokerage Account' : 'Crypto Wallet'} />
        {form.type === 'brokerage' ? (
          <>
            <ReviewRow label="Platform"        value={form.platform} />
            <ReviewRow label="Portfolio name"  value={form.name} />
          </>
        ) : (
          <>
            <ReviewRow label="Blockchain"      value={chainLabel} />
            <ReviewRow label="Wallet address"  value={`${form.address.slice(0, 10)}…${form.address.slice(-6)}`} />
          </>
        )}
      </div>
      {submitError && (
        <p style={{ fontSize: '0.8rem', color: 'var(--color-danger)' }}>{submitError}</p>
      )}
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={() => setStep(1)} disabled={loading}>Back</Button>
        <Button variant="primary" onClick={handleConfirm} loading={loading}>Connect</Button>
      </div>
    </div>
  )

  const stepContent = [step0, form.type === 'crypto' ? step1Crypto : step1Brokerage, step2]
  const stepTitles  = ['Connect Portfolio', 'Portfolio Details', 'Review & Confirm']

  return (
    <Modal open={open} onClose={handleClose} title={stepTitles[step] ?? 'Connect Portfolio'} width={520}>
      <StepDots current={step} total={3} />
      {stepContent[step]}
    </Modal>
  )
}

// ── Asset type badge ───────────────────────────────────────────────────────

function AssetTypeBadge({ type }: { type: string }) {
  const map: Record<string, 'accent' | 'neutral' | 'positive' | 'warning'> = {
    etf: 'positive', stock: 'neutral', bond: 'warning', crypto: 'accent', other: 'neutral',
  }
  return <Badge variant={map[type] ?? 'neutral'}>{type.toUpperCase()}</Badge>
}

// ── Main page ──────────────────────────────────────────────────────────────

export default function Portfolio(): React.JSX.Element {
  const { portfolios, assets, selectedPortfolioId, isLoading, loadAssets, connect, connectWallet, deletePortfolio } = usePortfolio()
  const [showWizard, setShowWizard] = useState(false)

  const totalValue        = portfolios.reduce((sum, p) => sum + p.totalValue, 0)
  const selectedPortfolio = portfolios.find((p) => p.id === selectedPortfolioId)

  // Auto-select first portfolio on load
  useEffect(() => {
    if (portfolios.length > 0 && selectedPortfolioId === null) {
      loadAssets(portfolios[0]!.id)
    }
  }, [portfolios, selectedPortfolioId, loadAssets])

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
            Investment Portfolios
          </h1>
          {portfolios.length > 0 && (
            <p style={{ color: 'var(--color-muted)', fontSize: '0.875rem', marginTop: '0.2rem' }}>
              Total value: <strong style={{ color: 'var(--color-accent)' }}>{fmt(totalValue)}</strong>
            </p>
          )}
        </div>
        <Button variant="primary" onClick={() => setShowWizard(true)}>
          + Connect Portfolio
        </Button>
      </div>

      {portfolios.length === 0 ? (

        /* ── Empty state ── */
        <div style={{ textAlign: 'center', padding: '4rem 2rem', color: 'var(--color-muted)' }}>
          <p style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>📊</p>
          <p style={{ fontWeight: 600, fontSize: '1rem', marginBottom: '0.4rem', color: 'var(--color-text)' }}>
            No portfolios connected
          </p>
          <p style={{ fontSize: '0.875rem', marginBottom: '1.5rem' }}>
            Connect a brokerage account or crypto wallet to track your investments
          </p>
          <Button variant="primary" onClick={() => setShowWizard(true)}>Connect Portfolio</Button>
        </div>

      ) : (
        <>
          {/* ── Portfolio cards ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1rem' }}>
            {portfolios.map((p) => (
              <button
                key={p.id}
                onClick={() => loadAssets(p.id)}
                style={{
                  background: 'var(--color-surface)',
                  border: `2px solid ${p.id === selectedPortfolioId ? 'var(--color-accent)' : 'var(--color-border)'}`,
                  borderRadius: '0.625rem',
                  padding: '1.25rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontFamily: 'inherit',
                  transition: 'border-color 0.15s',
                }}
                onMouseEnter={(e) => {
                  if (p.id !== selectedPortfolioId)
                    e.currentTarget.style.borderColor = 'var(--color-accent)'
                }}
                onMouseLeave={(e) => {
                  if (p.id !== selectedPortfolioId)
                    e.currentTarget.style.borderColor = 'var(--color-border)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                  <div>
                    <p style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--color-text)', marginBottom: '0.2rem' }}>
                      {p.name}
                    </p>
                    <p style={{ fontSize: '0.78rem', color: 'var(--color-muted)' }}>{p.platform}</p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Badge variant={p.type === 'crypto' ? 'accent' : 'neutral'}>
                      {p.type === 'crypto' ? 'Crypto' : 'Brokerage'}
                    </Badge>
                    <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); deletePortfolio(p.id) }} style={{ padding: '0.15rem 0.4rem', fontSize: '0.7rem', color: 'var(--color-muted)' }}>
                      ✕
                    </Button>
                  </div>
                </div>
                <p style={{ fontWeight: 700, fontSize: '1.25rem', color: 'var(--color-accent)' }}>
                  {fmt(p.totalValue, p.currency)}
                </p>
              </button>
            ))}
          </div>

          {/* ── Holdings table for selected portfolio ── */}
          {selectedPortfolio && (
            <Card title={`${selectedPortfolio.name} — Holdings`}>
              {assets.length === 0 ? (
                <p style={{ color: 'var(--color-muted)', fontSize: '0.875rem' }}>
                  No assets in this portfolio yet.
                </p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
                        {['Symbol', 'Name', 'Type', 'Qty', 'Price', 'Value'].map((col) => (
                          <th
                            key={col}
                            style={{
                              padding: '0.5rem 0.75rem',
                              textAlign: ['Price', 'Value', 'Qty'].includes(col) ? 'right' : 'left',
                              color: 'var(--color-muted)',
                              fontWeight: 500,
                              fontSize: '0.75rem',
                            }}
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {assets.map((a) => (
                        <tr key={a.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                          <td style={{ padding: '0.75rem', fontWeight: 700, color: 'var(--color-accent)', fontFamily: 'monospace' }}>
                            {a.symbol}
                          </td>
                          <td style={{ padding: '0.75rem', color: 'var(--color-text)' }}>{a.name}</td>
                          <td style={{ padding: '0.75rem' }}>
                            <AssetTypeBadge type={a.assetType} />
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', color: 'var(--color-text)' }}>{a.quantity}</td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', color: 'var(--color-text)' }}>
                            {fmt(a.currentPrice, a.currency)}
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 600, color: 'var(--color-text)' }}>
                            {fmt(a.quantity * a.currentPrice, a.currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr style={{ borderTop: '2px solid var(--color-border)' }}>
                        <td
                          colSpan={5}
                          style={{ padding: '0.75rem', fontWeight: 600, color: 'var(--color-muted)', fontSize: '0.8rem' }}
                        >
                          Total
                        </td>
                        <td
                          style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 700, color: 'var(--color-accent)', fontSize: '1rem' }}
                        >
                          {fmt(
                            assets.reduce((sum, a) => sum + a.quantity * a.currentPrice, 0),
                            selectedPortfolio.currency,
                          )}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </Card>
          )}
        </>
      )}

      {/* ── Connect wizard ── */}
      <ConnectWizard
        open={showWizard}
        onClose={() => setShowWizard(false)}
        connect={connect}
        connectWallet={connectWallet}
      />
    </div>
  )
}
