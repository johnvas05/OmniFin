import React, { useState, useEffect } from 'react'
import { usePortfolio } from '../hooks/usePortfolio'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import Modal from '../components/ui/Modal'
import Input from '../components/ui/Input'
import Select from '../components/ui/Select'
import Spinner from '../components/ui/Spinner'
import type { ConnectPortfolioInput, PortfolioLookupResult } from '@shared/schema'

// ── Constants ──────────────────────────────────────────────────────────────

const KNOWN_PLATFORMS = [
  'Alpaca', 'Trading 212', 'Binance',
  'DEGIRO', 'Interactive Brokers', 'eToro',
  'Saxo Bank', 'Revolut', 'XTB', 'Fidelity', 'Other',
]

// Platforms backed by real APIs
const REAL_PLATFORMS      = new Set(['Alpaca', 'Trading 212', 'Binance'])
// Platforms that only need one key (no secret)
const SINGLE_KEY_PLATFORMS = new Set(['Trading 212'])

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
  username: string
  password: string
  label:    string
  chain:    string
  address:  string
}

const EMPTY_FORM: WizardForm = {
  type: null, platform: '', username: '', password: '', label: '', chain: 'ethereum', address: '',
}

interface ConnectWizardProps {
  open:          boolean
  onClose:       () => void
  connect:       (input: ConnectPortfolioInput) => Promise<{ id: string }>
  connectWallet: (address: string, chain: string) => Promise<void>
  lookup:        (platform: string, username: string, password: string) => Promise<PortfolioLookupResult>
  onConnected:   (portfolioId: string) => void
}

function ConnectWizard({ open, onClose, connect, connectWallet, lookup, onConnected }: ConnectWizardProps) {
  const [step, setStep]               = useState(0)
  const [form, setForm]               = useState<WizardForm>(EMPTY_FORM)
  const [errors, setErrors]           = useState<Partial<Record<keyof WizardForm, string>>>({})
  const [loading, setLoading]         = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [lookupResult, setLookupResult] = useState<PortfolioLookupResult | null>(null)
  const [requestOpen,     setRequestOpen]     = useState(false)
  const [showRequestForm, setShowRequestForm] = useState(false)
  const [requestName,     setRequestName]     = useState('')
  const [requestSent,     setRequestSent]     = useState(false)

  function reset() {
    setStep(0); setForm(EMPTY_FORM); setErrors({})
    setLoading(false); setSubmitError(null); setLookupResult(null)
    setRequestOpen(false); setShowRequestForm(false); setRequestName(''); setRequestSent(false)
  }

  function handleClose() { reset(); onClose() }

  // Step 1 → 2 for brokerage: call lookup first, advance only on success
  async function handlePreview() {
    const errs: Partial<Record<keyof WizardForm, string>> = {}
    if (!form.platform) errs.platform = 'Select a platform'
    if (!form.username.trim()) errs.username = 'Username is required'
    if (!form.password.trim()) errs.password = 'Password is required'
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    setLoading(true)
    setSubmitError(null)
    try {
      const result = await lookup(form.platform, form.username.trim(), form.password)
      setLookupResult(result)
      setStep(2)
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not connect to brokerage. Check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  function validateCrypto(): boolean {
    const errs: Partial<Record<keyof WizardForm, string>> = {}
    if (!form.address.trim()) errs.address = 'Wallet address is required'
    else if (!isValidEVM(form.address.trim())) errs.address = 'Must be a valid EVM address (0x… 42 chars)'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function handleConnect() {
    setLoading(true)
    setSubmitError(null)
    try {
      if (form.type === 'brokerage') {
        const portfolio = await connect({
          platform: form.platform,
          username: form.username.trim(),
          password: form.password,
          label:    form.label.trim() || undefined,
        })
        onConnected(portfolio.id)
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

  const totalSteps = form.type === 'crypto' ? 3 : 4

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
              flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem',
              padding: '1.5rem 1rem', background: 'var(--color-bg)', border: '2px solid var(--color-border)',
              borderRadius: '0.625rem', cursor: 'pointer', color: 'var(--color-text)',
              fontFamily: 'inherit', transition: 'border-color 0.15s',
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

  // ── Step 1a: Brokerage credentials ────────────────────────────────────────

  const isRealPlatform   = REAL_PLATFORMS.has(form.platform)
  const isSingleKey      = SINGLE_KEY_PLATFORMS.has(form.platform)
  const keyLabel         = isRealPlatform ? 'API Key' : 'Username'
  const secretLabel      = form.platform === 'Alpaca' ? 'API Secret' : 'Password'

  const step1Brokerage = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', margin: 0 }}>
        {isRealPlatform
          ? 'Enter your API credentials to import live holdings.'
          : 'Enter your brokerage login credentials. We\'ll fetch your portfolio and holdings automatically.'}
      </p>
      <Select
        label="Platform"
        value={form.platform}
        onChange={(v) => { setForm((f) => ({ ...f, platform: v, username: '', password: '' })); setErrors({}) }}
        options={KNOWN_PLATFORMS.map((p) => ({
          value: p,
          label: REAL_PLATFORMS.has(p) ? `${p} ✓ Real API` : p,
        }))}
        placeholder="Select a brokerage…"
        error={errors.platform}
      />
      <Input
        label={keyLabel}
        placeholder={isRealPlatform ? `Your ${form.platform} API key` : 'Your brokerage username'}
        value={form.username}
        onChange={(e) => { setForm((f) => ({ ...f, username: e.target.value })); setErrors({}) }}
        autoFocus
      />
      {!isSingleKey && (
        <Input
          label={secretLabel}
          type="password"
          placeholder={isRealPlatform ? `Your ${form.platform} API secret` : 'Your brokerage password'}
          value={form.password}
          onChange={(e) => { setForm((f) => ({ ...f, password: e.target.value })); setErrors({}) }}
          onKeyDown={(e) => e.key === 'Enter' && handlePreview()}
        />
      )}
      {errors.username && <span style={{ fontSize: '0.8rem', color: 'var(--color-danger)' }}>{errors.username}</span>}
      {errors.password && <span style={{ fontSize: '0.8rem', color: 'var(--color-danger)' }}>{errors.password}</span>}
      {submitError && (
        <div style={{ padding: '0.6rem 0.75rem', background: 'rgba(239,68,68,0.08)', borderRadius: '0.375rem', fontSize: '0.8rem', color: 'var(--color-danger)', borderLeft: '3px solid var(--color-danger)' }}>
          {submitError}
        </div>
      )}
      <div style={{ marginTop: '0.25rem', padding: '0.65rem 0.75rem', background: 'rgba(0,200,150,0.06)', borderRadius: '0.375rem', fontSize: '0.78rem', color: 'var(--color-muted)', borderLeft: '3px solid var(--color-accent)' }}>
        {isRealPlatform
          ? 'Your API credentials are used only to fetch holdings and are never stored.'
          : 'Your credentials are verified securely and never stored on this device.'}
      </div>

      {requestOpen ? (
        <div style={{ background: 'var(--color-bg)', border: '1px solid var(--color-border)', borderRadius: '0.5rem', padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {requestSent ? (
            <p style={{ color: 'var(--color-positive)', fontSize: '0.8rem' }}>✓ Request submitted!</p>
          ) : showRequestForm ? (
            <>
              <Input label="Platform name" value={requestName} onChange={(e) => setRequestName(e.target.value)} placeholder="e.g. Vanguard" />
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Button size="sm" variant="primary" onClick={handleRequestPlatform} disabled={!requestName.trim()}>Submit request</Button>
                <Button size="sm" variant="ghost" onClick={() => setShowRequestForm(false)}>← Back</Button>
              </div>
            </>
          ) : (
            <>
              <p style={{ fontSize: '0.8rem', color: 'var(--color-text)', fontWeight: 600 }}>Platform not listed? Choose an option:</p>
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                {[
                  { icon: '📬', label: 'Request platform', desc: 'Submit a request to add your brokerage', onClick: () => setShowRequestForm(true) },
                  { icon: '🔑', label: 'Connect wallet', desc: 'Use a decentralized crypto wallet instead', onClick: () => { setForm((f) => ({ ...f, type: 'crypto' })); setRequestOpen(false) } },
                ].map((opt) => (
                  <button key={opt.label} onClick={opt.onClick}
                    style={{ flex: 1, padding: '0.75rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '0.5rem', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', transition: 'border-color 0.15s' }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-accent)' }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border)' }}
                  >
                    <div style={{ fontSize: '1rem', marginBottom: '0.25rem' }}>{opt.icon}</div>
                    <div style={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--color-text)' }}>{opt.label}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', marginTop: '0.15rem', lineHeight: 1.4 }}>{opt.desc}</div>
                  </button>
                ))}
              </div>
              <button onClick={() => setRequestOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted)', fontSize: '0.75rem', fontFamily: 'inherit', textAlign: 'left' }}>← Cancel</button>
            </>
          )}
        </div>
      ) : (
        <button onClick={() => setRequestOpen(true)} style={{ background: 'none', border: 'none', color: 'var(--color-accent)', fontSize: '0.8rem', cursor: 'pointer', textAlign: 'left', padding: 0, fontFamily: 'inherit' }}>
          Can't find your platform? Request it →
        </button>
      )}

      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={() => setStep(0)}>Back</Button>
        <Button variant="primary" onClick={handlePreview} loading={loading}>Preview Account →</Button>
      </div>
    </div>
  )

  // ── Step 1b: Crypto wallet ────────────────────────────────────────────────

  const step1Crypto = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <Select label="Blockchain" value={form.chain} onChange={(v) => setForm((f) => ({ ...f, chain: v }))} options={CHAINS} />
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
        <Button variant="primary" onClick={() => { if (validateCrypto()) setStep(2) }}>Review</Button>
      </div>
    </div>
  )

  // ── Step 2: Account mapping (brokerage) / Review (crypto) ─────────────────

  const chainLabel = CHAINS.find((c) => c.value === form.chain)?.label ?? form.chain

  const step2 = form.type === 'brokerage' && lookupResult ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1rem', background: 'rgba(0,200,150,0.06)', border: '1px solid rgba(0,200,150,0.25)', borderRadius: '0.5rem' }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--color-text)' }}>{lookupResult.portfolioName}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.1rem' }}>{form.platform} · {lookupResult.currency}</div>
        </div>
        <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--color-accent)' }}>
          {fmt(lookupResult.holdings.reduce((s, h) => s + h.quantity * h.currentPrice, 0), lookupResult.currency)}
        </div>
      </div>

      <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        Holdings ({lookupResult.holdings.length})
      </div>
      <div style={{ maxHeight: 200, overflowY: 'auto', border: '1px solid var(--color-border)', borderRadius: '0.5rem' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
          <thead>
            <tr style={{ background: 'var(--color-bg)' }}>
              {['Symbol', 'Name', 'Qty', 'Price', 'Value'].map((h, i) => (
                <th key={h} style={{ padding: '0.4rem 0.65rem', textAlign: i >= 2 ? 'right' : 'left', color: 'var(--color-muted)', fontWeight: 500, fontSize: '0.72rem' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lookupResult.holdings.map((h) => (
              <tr key={h.ticker} style={{ borderTop: '1px solid var(--color-border)' }}>
                <td style={{ padding: '0.45rem 0.65rem', fontWeight: 700, color: 'var(--color-accent)', fontFamily: 'monospace', fontSize: '0.8rem' }}>{h.ticker}</td>
                <td style={{ padding: '0.45rem 0.65rem', color: 'var(--color-text)', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.name}</td>
                <td style={{ padding: '0.45rem 0.65rem', textAlign: 'right', color: 'var(--color-text)' }}>{h.quantity}</td>
                <td style={{ padding: '0.45rem 0.65rem', textAlign: 'right', color: 'var(--color-text)' }}>{fmt(h.currentPrice, h.currency)}</td>
                <td style={{ padding: '0.45rem 0.65rem', textAlign: 'right', fontWeight: 600, color: 'var(--color-text)' }}>{fmt(h.quantity * h.currentPrice, h.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ fontSize: '0.78rem', color: 'var(--color-muted)', margin: 0 }}>
        These holdings will be imported into your portfolio. Confirm to proceed.
      </p>
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
        <Button variant="primary" onClick={() => setStep(3)}>Confirm →</Button>
      </div>
    </div>
  ) : (
    // Crypto review
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ background: 'var(--color-bg)', border: '1px solid var(--color-border)', borderRadius: '0.625rem', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <ReviewRow label="Type"           value="Crypto Wallet" />
        <ReviewRow label="Blockchain"     value={chainLabel} />
        <ReviewRow label="Wallet address" value={`${form.address.slice(0, 10)}…${form.address.slice(-6)}`} />
      </div>
      {submitError && <p style={{ fontSize: '0.8rem', color: 'var(--color-danger)' }}>{submitError}</p>}
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={() => setStep(1)} disabled={loading}>Back</Button>
        <Button variant="primary" onClick={handleConnect} loading={loading}>Connect Wallet</Button>
      </div>
    </div>
  )

  // ── Step 3: Label + final connect (brokerage only) ────────────────────────

  const step3 = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', margin: 0 }}>
        Give your portfolio an optional nickname so you can find it easily.
      </p>
      <Input
        label="Nickname (optional)"
        placeholder={`e.g. "My ${form.platform} Portfolio"`}
        value={form.label}
        onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
        autoFocus
      />
      {submitError && (
        <div style={{ padding: '0.6rem 0.75rem', background: 'rgba(239,68,68,0.08)', borderRadius: '0.375rem', fontSize: '0.8rem', color: 'var(--color-danger)', borderLeft: '3px solid var(--color-danger)' }}>
          {submitError}
        </div>
      )}
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={() => setStep(2)} disabled={loading}>Back</Button>
        <Button variant="primary" onClick={handleConnect} loading={loading}>Connect Portfolio</Button>
      </div>
    </div>
  )

  const stepContent = [step0, form.type === 'crypto' ? step1Crypto : step1Brokerage, step2, step3]
  const stepTitles  = ['Connect Portfolio', 'Log In', 'Account Mapping', 'Add Label']

  return (
    <Modal open={open} onClose={handleClose} title={stepTitles[step] ?? 'Connect Portfolio'} width={540}>
      <StepDots current={step} total={totalSteps} />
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
  const { portfolios, assets, selectedPortfolioId, isLoading, loadAssets, connect, lookup, connectWallet, deletePortfolio, refreshPrices } = usePortfolio()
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
              <div
                key={p.id}
                role="button"
                tabIndex={0}
                onClick={() => loadAssets(p.id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); loadAssets(p.id) } }}
                style={{
                  background: 'var(--color-surface)',
                  border: `2px solid ${p.id === selectedPortfolioId ? 'var(--color-accent)' : 'var(--color-border)'}`,
                  borderRadius: '0.625rem',
                  padding: '1.25rem',
                  cursor: 'pointer',
                  textAlign: 'left',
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
              </div>
            ))}
          </div>

          {/* ── Holdings table for selected portfolio ── */}
          {selectedPortfolio && (
            <Card title={`${selectedPortfolio.name} — Holdings`} actions={
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => { await refreshPrices(selectedPortfolio.id) }}
              >
                ↻ Refresh Prices
              </Button>
            }>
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
        lookup={lookup}
        onConnected={(id) => { setShowWizard(false); loadAssets(id) }}
      />
    </div>
  )
}
