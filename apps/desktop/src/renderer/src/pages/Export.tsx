import { useState } from 'react'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import type { ExportOptions, ExportSection, ExportPeriod } from '@shared/ipc'

// ── Types ─────────────────────────────────────────────────────────────────────
type Format = 'pdf' | 'csv'

const SECTIONS: { id: ExportSection; label: string; desc: string; icon: string }[] = [
  { id: 'transactions', label: 'Bank Accounts & Transactions', desc: 'Balances, IBAN, transaction history',       icon: '🏦' },
  { id: 'portfolio',    label: 'Investment Portfolios',         desc: 'Holdings, allocation, individual assets',   icon: '📈' },
  { id: 'assets',       label: 'Non-Liquid Assets',            desc: 'Real estate, vehicles and their values',    icon: '🏠' },
  { id: 'goals',        label: 'Financial Goals',              desc: 'Savings progress and expense budgets',      icon: '🎯' },
]

const PERIODS: { id: ExportPeriod; label: string }[] = [
  { id: '1m',  label: 'Last month'  },
  { id: '3m',  label: 'Last 3 months' },
  { id: '6m',  label: 'Last 6 months' },
  { id: '1y',  label: 'Last year'   },
  { id: 'all', label: 'All time'    },
]

// ── Section Checkbox ──────────────────────────────────────────────────────────
function SectionRow({
  id, label, desc, icon, checked, onChange,
}: {
  id: ExportSection; label: string; desc: string; icon: string
  checked: boolean; onChange: (id: ExportSection, v: boolean) => void
}) {
  return (
    <label
      style={{
        display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem 1rem',
        border: `1px solid ${checked ? 'var(--color-accent)' : 'var(--color-border)'}`,
        borderRadius: '0.5rem', cursor: 'pointer',
        background: checked ? 'rgba(0,200,150,0.06)' : 'var(--color-bg)',
        transition: 'border-color 0.15s, background 0.15s',
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(id, e.target.checked)}
        style={{ accentColor: 'var(--color-accent)', width: 16, height: 16, cursor: 'pointer', flexShrink: 0 }}
      />
      <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>{icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text)' }}>{label}</div>
        <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}>{desc}</div>
      </div>
      {checked && <Badge variant="positive" style={{ fontSize: '0.6rem', flexShrink: 0 }}>✓</Badge>}
    </label>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function Export(): React.JSX.Element {
  const [format,   setFormat]   = useState<Format>('pdf')
  const [sections, setSections] = useState<Set<ExportSection>>(new Set(['transactions', 'portfolio', 'assets', 'goals']))
  const [period,   setPeriod]   = useState<ExportPeriod>('all')
  const [status,   setStatus]   = useState<'idle' | 'generating' | 'done' | 'cancelled' | 'error'>('idle')
  const [result,   setResult]   = useState<{ path?: string; error?: string }>({})

  const toggleSection = (id: ExportSection, checked: boolean) => {
    setSections((prev) => {
      const next = new Set(prev)
      checked ? next.add(id) : next.delete(id)
      return next
    })
  }

  const handleGenerate = async () => {
    setStatus('generating')
    setResult({})
    try {
      const options: ExportOptions = {
        format,
        sections: Array.from(sections),
        period,
      }
      const res = await window.api['export:generate'](options)

      if (res.cancelled) {
        setStatus('cancelled')
      } else {
        setStatus('done')
        setResult({ path: res.path })
      }
    } catch (e) {
      setStatus('error')
      setResult({ error: e instanceof Error ? e.message : 'Export failed' })
    }
  }

  const sectionCount = sections.size

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Header */}
      <div>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-text)' }}>Export Financial Report</h1>
        <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginTop: '0.3rem' }}>
          Generate a PDF or CSV report of your financial data. The file will be saved to your computer.
        </p>
      </div>

      {/* Format selector */}
      <Card title="Report Format">
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          {(['pdf', 'csv'] as Format[]).map((f) => (
            <button
              key={f}
              onClick={() => setFormat(f)}
              style={{
                flex: 1, padding: '1rem 1.25rem', borderRadius: '0.5rem', cursor: 'pointer',
                border: `2px solid ${format === f ? 'var(--color-accent)' : 'var(--color-border)'}`,
                background: format === f ? 'rgba(0,200,150,0.08)' : 'var(--color-bg)',
                fontFamily: 'inherit', textAlign: 'left',
                transition: 'border-color 0.15s, background 0.15s',
              }}
            >
              <div style={{ fontSize: '1.4rem', marginBottom: '0.4rem' }}>
                {f === 'pdf' ? '📄' : '📊'}
              </div>
              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: format === f ? 'var(--color-accent)' : 'var(--color-text)' }}>
                {f.toUpperCase()}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
                {f === 'pdf'
                  ? 'Formatted report, suitable for printing or sharing'
                  : 'Spreadsheet-compatible, ideal for further analysis'}
              </div>
            </button>
          ))}
        </div>
      </Card>

      {/* Sections */}
      <Card title="What to Include">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {SECTIONS.map((s) => (
            <SectionRow
              key={s.id}
              {...s}
              checked={sections.has(s.id)}
              onChange={toggleSection}
            />
          ))}
        </div>
        {sectionCount === 0 && (
          <p style={{ fontSize: '0.8rem', color: 'var(--color-warning)', marginTop: '0.5rem' }}>
            ⚠ Select at least one section to include in the report.
          </p>
        )}
      </Card>

      {/* Period */}
      <Card title="Time Period">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {PERIODS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              style={{
                padding: '0.4rem 0.875rem', fontSize: '0.8rem', fontWeight: 500,
                borderRadius: '9999px', cursor: 'pointer', fontFamily: 'inherit',
                border: `1px solid ${period === p.id ? 'var(--color-accent)' : 'var(--color-border)'}`,
                background: period === p.id ? 'var(--color-accent)' : 'var(--color-bg)',
                color:      period === p.id ? '#0f1117' : 'var(--color-muted)',
                transition: 'background 0.15s, border-color 0.15s',
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <p style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.5rem' }}>
          Applies to transaction history. Account balances and portfolio values are always current.
        </p>
      </Card>

      {/* Summary + Generate */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text)' }}>
              Ready to export
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
              {format.toUpperCase()} · {sectionCount} section{sectionCount !== 1 ? 's' : ''} · {PERIODS.find((p) => p.id === period)?.label}
            </div>
          </div>
          <Button
            variant="primary"
            size="lg"
            disabled={sectionCount === 0 || status === 'generating'}
            loading={status === 'generating'}
            onClick={handleGenerate}
          >
            {status === 'generating' ? 'Generating…' : `Generate ${format.toUpperCase()} Report`}
          </Button>
        </div>

        {/* Status feedback */}
        {status === 'done' && result.path && (
          <div style={{ marginTop: '1rem', padding: '0.875rem 1rem', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '0.5rem', display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.1rem', flexShrink: 0 }}>✅</span>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-positive)' }}>Report saved successfully</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.2rem', wordBreak: 'break-all' }}>
                {result.path}
              </div>
            </div>
          </div>
        )}

        {status === 'cancelled' && (
          <div style={{ marginTop: '1rem', padding: '0.875rem 1rem', background: 'rgba(107,114,128,0.1)', border: '1px solid var(--color-border)', borderRadius: '0.5rem', fontSize: '0.85rem', color: 'var(--color-muted)' }}>
            Export cancelled — no file was saved.
          </div>
        )}

        {status === 'error' && (
          <div style={{ marginTop: '1rem', padding: '0.875rem 1rem', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '0.5rem', display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.1rem', flexShrink: 0 }}>❌</span>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-negative)' }}>Export failed</div>
              {result.error && (
                <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>{result.error}</div>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Tips */}
      <div style={{ padding: '1rem 1.25rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '0.625rem' }}>
        <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.5rem' }}>💡 Tips</div>
        <ul style={{ fontSize: '0.78rem', color: 'var(--color-muted)', paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
          <li>PDF reports are formatted for printing or sharing with your accountant.</li>
          <li>CSV reports can be opened in Excel or Google Sheets for further analysis.</li>
          <li>Reports contain a snapshot of your data at the time of generation.</li>
          <li>Keep reports in a secure location — they contain sensitive financial data.</li>
        </ul>
      </div>
    </div>
  )
}
