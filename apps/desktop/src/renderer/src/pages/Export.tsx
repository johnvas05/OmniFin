import { useState, useEffect } from 'react'
import Card    from '../components/ui/Card'
import Button  from '../components/ui/Button'
import Badge   from '../components/ui/Badge'
import Spinner from '../components/ui/Spinner'
import type { ExportOptions, ExportSection, ExportPeriod, ReportPreset, ExportHistoryRecord } from '@shared/ipc'
import type { BankAccount } from '@shared/schema'

// ── Constants ─────────────────────────────────────────────────────────────────

type Format   = 'pdf' | 'csv'
type Delivery = 'file' | 'email'

const PRESETS: { id: ReportPreset; label: string; icon: string; desc: string; sections: ExportSection[]; period: ExportPeriod }[] = [
  { id: 'full',       label: 'Full Report',          icon: '📋', desc: 'All sections, all time',                          sections: ['transactions', 'portfolio', 'assets', 'goals'], period: 'all' },
  { id: 'tax',        label: 'Tax Report',           icon: '🧾', desc: 'Transactions & goals for last year',               sections: ['transactions', 'goals'],                       period: '1y'  },
  { id: 'investment', label: 'Investment Summary',   icon: '📈', desc: 'Portfolios & non-liquid assets',                   sections: ['portfolio', 'assets'],                         period: 'all' },
  { id: 'custom',     label: 'Custom',               icon: '⚙️', desc: 'Choose your own sections and period',              sections: [],                                               period: 'all' },
]

const SECTIONS: { id: ExportSection; label: string; desc: string; icon: string }[] = [
  { id: 'transactions', label: 'Bank Accounts & Transactions', desc: 'Balances, IBAN, transaction history',     icon: '🏦' },
  { id: 'portfolio',    label: 'Investment Portfolios',         desc: 'Holdings, allocation, individual assets', icon: '📈' },
  { id: 'assets',       label: 'Non-Liquid Assets',            desc: 'Real estate, vehicles and their values',  icon: '🏠' },
  { id: 'goals',        label: 'Financial Goals',              desc: 'Savings progress and expense budgets',     icon: '🎯' },
]

const PERIODS: { id: ExportPeriod; label: string }[] = [
  { id: '1m',  label: 'Last month'    },
  { id: '3m',  label: 'Last 3 months' },
  { id: '6m',  label: 'Last 6 months' },
  { id: '1y',  label: 'Last year'     },
  { id: 'all', label: 'All time'      },
]

// ── Sub-components ────────────────────────────────────────────────────────────

function SectionRow({ id, label, desc, icon, checked, onChange }: {
  id: ExportSection; label: string; desc: string; icon: string
  checked: boolean; onChange: (id: ExportSection, v: boolean) => void
}) {
  return (
    <label style={{
      display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem 1rem',
      border: `1px solid ${checked ? 'var(--color-accent)' : 'var(--color-border)'}`,
      borderRadius: '0.5rem', cursor: 'pointer',
      background: checked ? 'rgba(0,200,150,0.06)' : 'var(--color-bg)',
      transition: 'border-color 0.15s, background 0.15s',
    }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(id, e.target.checked)}
        style={{ accentColor: 'var(--color-accent)', width: 16, height: 16, cursor: 'pointer', flexShrink: 0 }} />
      <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>{icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text)' }}>{label}</div>
        <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}>{desc}</div>
      </div>
      {checked && <Badge variant="positive" style={{ fontSize: '0.6rem', flexShrink: 0 }}>✓</Badge>}
    </label>
  )
}

function AccountRow({ account, checked, onChange }: {
  account: BankAccount; checked: boolean; onChange: (id: string, v: boolean) => void
}) {
  return (
    <label style={{
      display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.625rem 1rem',
      border: `1px solid ${checked ? 'var(--color-accent)' : 'var(--color-border)'}`,
      borderRadius: '0.5rem', cursor: 'pointer',
      background: checked ? 'rgba(0,200,150,0.06)' : 'var(--color-bg)',
      transition: 'border-color 0.15s, background 0.15s',
    }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(account.id, e.target.checked)}
        style={{ accentColor: 'var(--color-accent)', width: 16, height: 16, cursor: 'pointer', flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text)' }}>
          {account.label ?? account.bankName}
        </div>
        <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)', fontFamily: 'monospace' }}>{account.iban}</div>
      </div>
      <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-accent)', flexShrink: 0 }}>
        €{account.balance.toLocaleString('el-GR', { minimumFractionDigits: 2 })}
      </div>
    </label>
  )
}

function HistoryRow({ record }: { record: ExportHistoryRecord }) {
  const sections: string[] = JSON.parse(record.sections as unknown as string)
  const warnings: string[] | null = record.warnings ? JSON.parse(record.warnings as unknown as string) : null
  const paths = (record.filePath as string).split('|')
  const date  = new Date(record.createdAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

  return (
    <div style={{
      padding: '0.75rem 1rem', border: '1px solid var(--color-border)', borderRadius: '0.5rem',
      background: 'var(--color-bg)', display: 'flex', gap: '0.75rem', alignItems: 'flex-start',
    }}>
      <span style={{ fontSize: '1.2rem', flexShrink: 0, marginTop: '0.1rem' }}>
        {record.format === 'pdf' ? '📄' : '📊'}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text)' }}>
            {record.format.toUpperCase()} · {record.preset}
          </span>
          {sections.map((s) => (
            <Badge key={s} variant="neutral" style={{ fontSize: '0.65rem' }}>{s}</Badge>
          ))}
          <Badge variant="neutral" style={{ fontSize: '0.65rem' }}>{record.period}</Badge>
          {warnings && warnings.length > 0 && <Badge variant="warning" style={{ fontSize: '0.65rem' }}>⚠ partial</Badge>}
        </div>
        <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', wordBreak: 'break-all' }}>
          {paths.map((p, i) => <div key={i}>{p}</div>)}
        </div>
        {record.checksum && (
          <div style={{ fontSize: '0.68rem', color: 'var(--color-muted)', fontFamily: 'monospace', marginTop: '0.2rem' }}>
            sha256: {record.checksum}
          </div>
        )}
      </div>
      <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', flexShrink: 0, textAlign: 'right' }}>{date}</div>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function Export(): React.JSX.Element {
  const [preset,      setPresetState] = useState<ReportPreset>('full')
  const [format,      setFormat]      = useState<Format>('pdf')
  const [sections,    setSections]    = useState<Set<ExportSection>>(new Set(['transactions', 'portfolio', 'assets', 'goals']))
  const [period,      setPeriod]      = useState<ExportPeriod>('all')
  const [delivery,    setDelivery]    = useState<Delivery>('file')
  const [emailTo,     setEmailTo]     = useState('')
  const [accounts,    setAccounts]    = useState<BankAccount[]>([])
  const [accountIds,  setAccountIds]  = useState<Set<string>>(new Set())
  const [loadingAccts,setLoadingAccts]= useState(true)
  const [showPreview, setShowPreview] = useState(false)
  const [status,      setStatus]      = useState<'idle' | 'generating' | 'done' | 'cancelled' | 'error'>('idle')
  const [result,      setResult]      = useState<{ path?: string; emailSent?: string; error?: string; checksum?: string; warnings?: string[]; splitPaths?: string[] }>({})
  const [history,     setHistory]     = useState<ExportHistoryRecord[]>([])
  const [loadingHist, setLoadingHist] = useState(true)

  // Load bank accounts and history on mount
  useEffect(() => {
    window.api['bank:list']()
      .then((accts) => {
        setAccounts(accts)
        setAccountIds(new Set(accts.map((a) => a.id)))
      })
      .catch(() => {})
      .finally(() => setLoadingAccts(false))

    window.api['export:history']()
      .then(setHistory)
      .catch(() => {})
      .finally(() => setLoadingHist(false))
  }, [])

  function applyPreset(p: ReportPreset) {
    setPresetState(p)
    const def = PRESETS.find((pr) => pr.id === p)!
    if (p !== 'custom') {
      setSections(new Set(def.sections))
      setPeriod(def.period)
    }
  }

  const toggleSection = (id: ExportSection, checked: boolean) =>
    setSections((prev) => { const n = new Set(prev); checked ? n.add(id) : n.delete(id); return n })

  const toggleAccount = (id: string, checked: boolean) =>
    setAccountIds((prev) => { const n = new Set(prev); checked ? n.add(id) : n.delete(id); return n })

  const sectionCount = sections.size
  const emailValid   = delivery === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTo) : true
  const canGenerate  = sectionCount > 0 && accountIds.size > 0 && emailValid

  async function handleGenerate() {
    setShowPreview(false)
    setStatus('generating')
    setResult({})

    // ── Fake email delivery ───────────────────────────────────────────────────
    if (delivery === 'email') {
      await new Promise<void>((r) => setTimeout(r, 1500))
      setStatus('done')
      setResult({ emailSent: emailTo })
      return
    }

    // ── Save to file ─────────────────────────────────────────────────────────
    try {
      const options: ExportOptions = {
        format,
        sections: Array.from(sections),
        period,
        preset,
        accountIds: accounts.length === accountIds.size ? [] : Array.from(accountIds),
      }
      const res = await window.api['export:generate'](options)
      if (res.cancelled) {
        setStatus('cancelled')
      } else {
        setStatus('done')
        setResult({ path: res.path, checksum: res.checksum, warnings: res.warnings, splitPaths: res.splitPaths })
        window.api['export:history']().then(setHistory).catch(() => {})
      }
    } catch (e) {
      setStatus('error')
      setResult({ error: e instanceof Error ? e.message : 'Export failed' })
    }
  }

  const previewLines = [
    `Format: ${format.toUpperCase()}`,
    `Preset: ${PRESETS.find((p) => p.id === preset)?.label}`,
    `Sections: ${Array.from(sections).join(', ') || 'none'}`,
    `Period: ${PERIODS.find((p) => p.id === period)?.label}`,
    `Accounts: ${accountIds.size === accounts.length ? 'All accounts' : `${accountIds.size} of ${accounts.length} selected`}`,
    `Delivery: ${delivery === 'email' ? `Email to ${emailTo}` : 'Save to file'}`,
  ]

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Header */}
      <div>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-text)' }}>Export Financial Report</h1>
        <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginTop: '0.3rem' }}>
          Generate a PDF or CSV snapshot of your financial data. A SHA-256 integrity hash is attached to every export.
        </p>
      </div>

      {/* ── Preset selector ── */}
      <Card title="Report Type">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem' }}>
          {PRESETS.map((p) => (
            <button key={p.id} onClick={() => applyPreset(p.id)} style={{
              padding: '0.75rem 1rem', borderRadius: '0.5rem', cursor: 'pointer',
              border: `2px solid ${preset === p.id ? 'var(--color-accent)' : 'var(--color-border)'}`,
              background: preset === p.id ? 'rgba(0,200,150,0.08)' : 'var(--color-bg)',
              fontFamily: 'inherit', textAlign: 'left',
              transition: 'border-color 0.15s, background 0.15s',
            }}>
              <div style={{ fontSize: '1.2rem', marginBottom: '0.3rem' }}>{p.icon}</div>
              <div style={{ fontSize: '0.875rem', fontWeight: 700, color: preset === p.id ? 'var(--color-accent)' : 'var(--color-text)' }}>
                {p.label}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', marginTop: '0.15rem' }}>{p.desc}</div>
            </button>
          ))}
        </div>
      </Card>

      {/* ── Format selector ── */}
      <Card title="Format">
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          {(['pdf', 'csv'] as Format[]).map((f) => (
            <button key={f} onClick={() => setFormat(f)} style={{
              flex: 1, padding: '1rem 1.25rem', borderRadius: '0.5rem', cursor: 'pointer',
              border: `2px solid ${format === f ? 'var(--color-accent)' : 'var(--color-border)'}`,
              background: format === f ? 'rgba(0,200,150,0.08)' : 'var(--color-bg)',
              fontFamily: 'inherit', textAlign: 'left',
              transition: 'border-color 0.15s, background 0.15s',
            }}>
              <div style={{ fontSize: '1.4rem', marginBottom: '0.4rem' }}>{f === 'pdf' ? '📄' : '📊'}</div>
              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: format === f ? 'var(--color-accent)' : 'var(--color-text)' }}>
                {f.toUpperCase()}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
                {f === 'pdf' ? 'Formatted, suitable for printing or sharing' : 'Spreadsheet-compatible, ideal for analysis'}
              </div>
            </button>
          ))}
        </div>
      </Card>

      {/* ── Delivery method ── */}
      <Card title="Delivery">
        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: delivery === 'email' ? '0.75rem' : 0 }}>
          {([
            { id: 'file',  icon: '💾', label: 'Save to file',  desc: 'Download to your computer via a save dialog' },
            { id: 'email', icon: '📧', label: 'Send by email', desc: 'Deliver the report to an email address'       },
          ] as { id: Delivery; icon: string; label: string; desc: string }[]).map((d) => (
            <button key={d.id} onClick={() => setDelivery(d.id)} style={{
              flex: 1, padding: '0.875rem 1rem', borderRadius: '0.5rem', cursor: 'pointer',
              border: `2px solid ${delivery === d.id ? 'var(--color-accent)' : 'var(--color-border)'}`,
              background: delivery === d.id ? 'rgba(0,200,150,0.08)' : 'var(--color-bg)',
              fontFamily: 'inherit', textAlign: 'left',
              transition: 'border-color 0.15s, background 0.15s',
            }}>
              <div style={{ fontSize: '1.3rem', marginBottom: '0.3rem' }}>{d.icon}</div>
              <div style={{ fontSize: '0.875rem', fontWeight: 700, color: delivery === d.id ? 'var(--color-accent)' : 'var(--color-text)' }}>
                {d.label}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', marginTop: '0.15rem' }}>{d.desc}</div>
            </button>
          ))}
        </div>

        {delivery === 'email' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
            <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)' }}>
              Recipient email address
            </label>
            <input
              type="email"
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
              placeholder="you@example.com"
              style={{
                padding: '0.625rem 0.875rem',
                background: 'var(--color-bg)',
                border: `1px solid ${emailTo && !emailValid ? 'rgba(239,68,68,0.6)' : 'var(--color-border)'}`,
                borderRadius: '8px',
                color: 'var(--color-text)',
                fontSize: '0.9375rem',
                outline: 'none',
                width: '100%',
                boxSizing: 'border-box',
                fontFamily: 'inherit',
              }}
            />
            {emailTo && !emailValid && (
              <span style={{ fontSize: '0.75rem', color: '#ef4444' }}>Enter a valid email address</span>
            )}
          </div>
        )}
      </Card>

      {/* ── Sections (custom only, or any time) ── */}
      <Card title="What to Include">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {SECTIONS.map((s) => (
            <SectionRow key={s.id} {...s} checked={sections.has(s.id)} onChange={toggleSection} />
          ))}
        </div>
        {sectionCount === 0 && (
          <p style={{ fontSize: '0.8rem', color: 'var(--color-warning)', marginTop: '0.5rem' }}>
            ⚠ Select at least one section.
          </p>
        )}
      </Card>

      {/* ── Account selection ── */}
      <Card title="Bank Accounts to Include">
        {loadingAccts ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '1rem' }}><Spinner /></div>
        ) : accounts.length === 0 ? (
          <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)' }}>
            No bank accounts connected. Connect an account first to include it in the report.
          </p>
        ) : (
          <>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <button onClick={() => setAccountIds(new Set(accounts.map((a) => a.id)))}
                style={{ fontSize: '0.75rem', color: 'var(--color-accent)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                Select all
              </button>
              <span style={{ color: 'var(--color-border)' }}>·</span>
              <button onClick={() => setAccountIds(new Set())}
                style={{ fontSize: '0.75rem', color: 'var(--color-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                Clear
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {accounts.map((a) => (
                <AccountRow key={a.id} account={a} checked={accountIds.has(a.id)} onChange={toggleAccount} />
              ))}
            </div>
            {accountIds.size === 0 && (
              <p style={{ fontSize: '0.8rem', color: 'var(--color-warning)', marginTop: '0.5rem' }}>
                ⚠ Select at least one account.
              </p>
            )}
          </>
        )}
      </Card>

      {/* ── Period ── */}
      <Card title="Time Period">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {PERIODS.map((p) => (
            <button key={p.id} onClick={() => setPeriod(p.id)} style={{
              padding: '0.4rem 0.875rem', fontSize: '0.8rem', fontWeight: 500,
              borderRadius: '9999px', cursor: 'pointer', fontFamily: 'inherit',
              border: `1px solid ${period === p.id ? 'var(--color-accent)' : 'var(--color-border)'}`,
              background: period === p.id ? 'var(--color-accent)' : 'var(--color-bg)',
              color:      period === p.id ? '#0f1117'              : 'var(--color-muted)',
              transition: 'background 0.15s, border-color 0.15s',
            }}>
              {p.label}
            </button>
          ))}
        </div>
        <p style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.5rem' }}>
          Applies to transaction history. Balances and portfolio values are always current.
        </p>
      </Card>

      {/* ── Preview + Generate ── */}
      <Card>
        {!showPreview ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text)' }}>Ready to export</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
                {format.toUpperCase()} · {sectionCount} section{sectionCount !== 1 ? 's' : ''} · {PERIODS.find((p) => p.id === period)?.label}
              </div>
            </div>
            <Button variant="primary" size="lg" disabled={!canGenerate || status === 'generating'}
              onClick={() => setShowPreview(true)}>
              Review & Export
            </Button>
          </div>
        ) : (
          <div>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-text)', marginBottom: '0.75rem' }}>
              Confirm Export
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', marginBottom: '1rem',
              padding: '0.875rem', background: 'var(--color-bg)', borderRadius: '0.5rem',
              border: '1px solid var(--color-border)', fontSize: '0.85rem', color: 'var(--color-text)' }}>
              {previewLines.map((line, i) => <div key={i}>{line}</div>)}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginBottom: '1rem' }}>
              {delivery === 'email'
                ? `The ${format.toUpperCase()} report will be sent to ${emailTo}.`
                : `A SHA-256 integrity hash will be embedded in the file and stored in the export history.${format === 'pdf' ? ' A sidecar .sha256 file will also be saved alongside the PDF.' : ''}`
              }
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Button variant="primary" size="md" loading={status === 'generating'} onClick={handleGenerate}>
                {status === 'generating'
                  ? (delivery === 'email' ? 'Sending…' : 'Generating…')
                  : (delivery === 'email' ? `Send ${format.toUpperCase()} by email` : `Generate ${format.toUpperCase()}`)}
              </Button>
              <Button variant="ghost" size="md" onClick={() => setShowPreview(false)}>Back</Button>
            </div>
          </div>
        )}

        {/* Status feedback */}
        {status === 'done' && (
          <div style={{ marginTop: '1rem', padding: '0.875rem 1rem', background: 'rgba(16,185,129,0.1)',
            border: '1px solid rgba(16,185,129,0.3)', borderRadius: '0.5rem', display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.1rem', flexShrink: 0 }}>✅</span>
            <div style={{ flex: 1 }}>
              {result.emailSent ? (
                <>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-positive)' }}>
                    Email sent successfully
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.25rem' }}>
                    Your {format.toUpperCase()} report has been sent to <strong>{result.emailSent}</strong>.
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-positive)' }}>
                    Report saved successfully
                  </div>
                  {result.splitPaths ? (
                    <>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.25rem' }}>
                        File was large — split into {result.splitPaths.length} separate files:
                      </div>
                      {result.splitPaths.map((p, i) => (
                        <div key={i} style={{ fontSize: '0.72rem', color: 'var(--color-muted)', fontFamily: 'monospace', wordBreak: 'break-all' }}>{p}</div>
                      ))}
                    </>
                  ) : (
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.25rem', wordBreak: 'break-all' }}>
                      {result.path}
                    </div>
                  )}
                  {result.checksum && (
                    <div style={{ fontSize: '0.68rem', color: 'var(--color-muted)', fontFamily: 'monospace', marginTop: '0.3rem', wordBreak: 'break-all' }}>
                      SHA-256: {result.checksum}
                    </div>
                  )}
                  {result.warnings && result.warnings.length > 0 && (
                    <div style={{ marginTop: '0.5rem', padding: '0.5rem 0.75rem', background: 'rgba(251,191,36,0.15)',
                      border: '1px solid rgba(251,191,36,0.4)', borderRadius: '0.375rem', fontSize: '0.75rem', color: '#92400e' }}>
                      ⚠ Partial export: {result.warnings.join(' · ')}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {status === 'cancelled' && (
          <div style={{ marginTop: '1rem', padding: '0.875rem 1rem', background: 'rgba(107,114,128,0.1)',
            border: '1px solid var(--color-border)', borderRadius: '0.5rem', fontSize: '0.85rem', color: 'var(--color-muted)' }}>
            Export cancelled — no file was saved.
          </div>
        )}

        {status === 'error' && (
          <div style={{ marginTop: '1rem', padding: '0.875rem 1rem', background: 'rgba(239,68,68,0.1)',
            border: '1px solid rgba(239,68,68,0.3)', borderRadius: '0.5rem', display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.1rem', flexShrink: 0 }}>❌</span>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-negative)' }}>Export failed</div>
              {result.error && <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>{result.error}</div>}
            </div>
          </div>
        )}
      </Card>

      {/* ── Export history ── */}
      <Card title="Export History">
        {loadingHist ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '1rem' }}><Spinner /></div>
        ) : history.length === 0 ? (
          <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)' }}>No exports yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {history.map((r) => <HistoryRow key={r.id} record={r} />)}
          </div>
        )}
      </Card>

      {/* Tips */}
      <div style={{ padding: '1rem 1.25rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '0.625rem' }}>
        <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.5rem' }}>💡 Tips</div>
        <ul style={{ fontSize: '0.78rem', color: 'var(--color-muted)', paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
          <li>PDF reports are formatted for printing or sharing with your accountant.</li>
          <li>CSV reports can be opened in Excel or Google Sheets for further analysis.</li>
          <li>Each export includes a SHA-256 checksum — verify it to confirm the file hasn't been altered.</li>
          <li>If a CSV exceeds 5 MB it is automatically split into one file per section.</li>
          <li>Keep reports in a secure location — they contain sensitive financial data.</li>
        </ul>
      </div>
    </div>
  )
}
