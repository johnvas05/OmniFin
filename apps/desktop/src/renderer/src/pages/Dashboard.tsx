import { useNavigate } from 'react-router-dom'
import { useAccounts } from '../hooks/useAccounts'
import { useAccountStore } from '../stores/accountStore'
import { useDashboard } from '../hooks/useDashboard'
import Card from '../components/ui/Card'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Spinner from '../components/ui/Spinner'
import type { ForecastPoint, Portfolio, Asset, Goal, NewsArticle } from '@shared/schema'

const fmt = (n: number, currency = 'EUR') =>
  new Intl.NumberFormat('el-GR', { style: 'currency', currency }).format(n)

// ── Liquidity Forecast chart ──────────────────────────────────────────────────
function ForecastChart({
  points,
  period,
  onPeriod,
}: {
  points:   ForecastPoint[]
  period:   '1w' | '1m' | '1y'
  onPeriod: (p: '1w' | '1m' | '1y') => void
}) {
  if (points.length === 0) {
    return (
      <div style={{ height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spinner size={18} />
      </div>
    )
  }

  const balances   = points.map((p) => p.balance)
  const maxB       = Math.max(...balances)
  const minB       = Math.min(...balances)
  const range      = maxB - minB || 1
  const lastPoint  = points[points.length - 1]!
  const firstPoint = points[0]!
  const delta      = lastPoint.balance - firstPoint.balance
  const isUp       = delta >= 0

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.6rem' }}>
        <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--color-muted)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
          Liquidity Forecast
        </div>
        <div style={{ display: 'flex', gap: '0.25rem' }}>
          {(['1w', '1m', '1y'] as const).map((p) => (
            <button
              key={p}
              onClick={() => onPeriod(p)}
              style={{
                padding: '0.15rem 0.5rem', fontSize: '0.65rem', fontWeight: 600,
                borderRadius: '0.25rem', border: '1px solid var(--color-border)',
                background: period === p ? 'var(--color-accent)' : 'transparent',
                color:      period === p ? '#0f1117' : 'var(--color-muted)',
                cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '3px', height: '64px' }}>
        {points.map((pt, i) => {
          const h = Math.max(((pt.balance - minB) / range) * 100, 4)
          const past = i < points.length * 0.5
          return (
            <div key={i} style={{ flex: 1 }}>
              <div style={{
                width: '100%', height: `${h}%`,
                background: past ? 'var(--color-accent)' : 'rgba(0,200,150,0.35)',
                borderRadius: '2px 2px 0 0', minHeight: '4px',
              }} />
            </div>
          )
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.2rem', marginTop: '0.3rem' }}>
        <span style={{ fontSize: '0.65rem', color: 'var(--color-muted)' }}>Now</span>
        <span style={{ fontSize: '0.65rem', color: isUp ? 'var(--color-positive)' : 'var(--color-negative)', fontWeight: 600 }}>
          {isUp ? '▲' : '▼'} {fmt(Math.abs(delta))} projected · End: {fmt(lastPoint.balance)}
        </span>
      </div>
    </div>
  )
}

// ── Asset Allocation donut ────────────────────────────────────────────────────
const PALETTE = ['var(--color-accent)', '#6366f1', '#f59e0b', '#ec4899', 'var(--color-muted)']

function DonutChart({ portfolios }: { portfolios: Portfolio[] }) {
  const total = portfolios.reduce((s, p) => s + p.totalValue, 0)

  if (portfolios.length === 0) {
    return (
      <div style={{ color: 'var(--color-muted)', fontSize: '0.8rem', textAlign: 'center', padding: '1rem 0' }}>
        No portfolios connected
      </div>
    )
  }

  let cumulative = 0
  const segments = portfolios.map((p, i) => {
    const pct  = total > 0 ? (p.totalValue / total) * 100 : 100 / portfolios.length
    const from = cumulative
    cumulative += pct
    return `${PALETTE[i % PALETTE.length]} ${from}% ${cumulative}%`
  })

  return (
    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '1.25rem' }}>
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <div style={{ width: 80, height: 80, borderRadius: '50%', background: `conic-gradient(${segments.join(', ')})` }} />
        <div style={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 48, height: 48, borderRadius: '50%',
          background: 'var(--color-surface)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <span style={{ fontSize: '0.55rem', fontWeight: 700, color: 'var(--color-muted)', textAlign: 'center', lineHeight: 1.2 }}>
            {fmt(total)}
          </span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
        {portfolios.map((p, i) => (
          <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem' }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: PALETTE[i % PALETTE.length], flexShrink: 0 }} />
            <span style={{ color: 'var(--color-muted)' }}>{p.platform}</span>
            <span style={{ fontWeight: 600, color: 'var(--color-text)', marginLeft: 'auto', paddingLeft: '0.5rem' }}>
              {total > 0 ? `${Math.round((p.totalValue / total) * 100)}%` : '—'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Top Performers ────────────────────────────────────────────────────────────
function TopPerformers({ assets }: { assets: Asset[] }) {
  const sorted = [...assets]
    .sort((a, b) => b.currentPrice * b.quantity - a.currentPrice * a.quantity)
    .slice(0, 4)

  if (sorted.length === 0) {
    return (
      <div style={{ color: 'var(--color-muted)', fontSize: '0.8rem', textAlign: 'center', padding: '1rem 0' }}>
        No assets yet — connect a portfolio
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      {sorted.map((a) => {
        const value = a.currentPrice * a.quantity
        return (
          <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.4rem 0', borderBottom: '1px solid var(--color-border)' }}>
            <div style={{
              width: 32, height: 32, borderRadius: '6px',
              background: 'var(--color-bg)', border: '1px solid var(--color-border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.55rem', fontWeight: 700, color: 'var(--color-accent)', flexShrink: 0,
              letterSpacing: '-0.3px',
            }}>
              {a.symbol.slice(0, 4)}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {a.name}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--color-muted)' }}>
                {a.assetType} · ×{a.quantity}
              </div>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text)' }}>
                {fmt(a.currentPrice)}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--color-accent)' }}>
                {fmt(value)}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ── Goal progress bar ─────────────────────────────────────────────────────────
function GoalBar({ goal }: { goal: Goal }) {
  if (goal.type === 'savings') {
    const pct  = Math.round(Math.min((goal.currentAmount / goal.targetAmount) * 100, 100))
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
          <span style={{ fontWeight: 600, color: 'var(--color-text)' }}>{goal.name}</span>
          <span style={{ fontWeight: 700, color: 'var(--color-accent)' }}>{pct}%</span>
        </div>
        <div style={{ height: 6, borderRadius: 9999, background: 'var(--color-border)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${pct}%`, borderRadius: 9999, background: 'var(--color-accent)', transition: 'width 0.4s' }} />
        </div>
        <div style={{ fontSize: '0.7rem', color: 'var(--color-muted)' }}>
          {fmt(goal.currentAmount)} of {fmt(goal.targetAmount)} target
        </div>
      </div>
    )
  }
  // expense goal
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
        <span style={{ fontWeight: 600, color: 'var(--color-text)' }}>{goal.name}</span>
        <Badge variant="neutral" style={{ fontSize: '0.6rem' }}>{goal.period}</Badge>
      </div>
      <div style={{ fontSize: '0.7rem', color: 'var(--color-muted)' }}>
        Budget: {fmt(goal.limitAmount)} / {goal.period}
      </div>
    </div>
  )
}

// ── News snippet ──────────────────────────────────────────────────────────────
function NewsSnippet({ article }: { article: NewsArticle }) {
  const timeAgo = (() => {
    const diffMs = Date.now() - article.publishedAt.getTime()
    const h = Math.floor(diffMs / 3_600_000)
    return h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`
  })()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', paddingBottom: '0.6rem', borderBottom: '1px solid var(--color-border)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
        <span style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--color-accent)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
          {article.tags[0] ?? 'NEWS'}
        </span>
        <span style={{ fontSize: '0.65rem', color: 'var(--color-muted)' }}>{timeAgo}</span>
      </div>
      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text)', lineHeight: 1.35 }}>
        {article.title}
      </span>
      <span style={{ fontSize: '0.7rem', color: 'var(--color-muted)' }}>{article.source}</span>
    </div>
  )
}

// ── Dashboard page ────────────────────────────────────────────────────────────
export default function Dashboard(): React.JSX.Element {
  const navigate = useNavigate()
  const { isLoading: accsLoading } = useAccounts()
  const { accounts } = useAccountStore()

  const {
    forecastPoints,
    portfolios,
    allAssets,
    goals,
    newsArticles,
    obligationReserved,
    isLoading: dashLoading,
    forecastPeriod,
    setForecastPeriod,
  } = useDashboard()

  const isLoading = accsLoading || dashLoading

  if (isLoading) {
    return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Spinner size={32} /></div>
  }

  // Group account balances by currency
  const balancesByCurrency = accounts.reduce<Record<string, number>>((acc, a) => {
    acc[a.currency] = (acc[a.currency] ?? 0) + a.balance
    return acc
  }, {})
  const eurTotal         = balancesByCurrency['EUR'] ?? 0
  const primaryDisplay   = eurTotal
  const otherCurrencies  = Object.entries(balancesByCurrency).filter(([c]) => c !== 'EUR')

  return (
    <div className="dashboard-grid">

      {/* ── LEFT COLUMN ──────────────────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

        {/* Net Worth + Forecast */}
        <Card>
          <div style={{ marginBottom: '1rem' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--color-muted)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: '0.3rem' }}>
              Total Net Worth
            </div>
            <div style={{ fontSize: '2.2rem', fontWeight: 700, color: 'var(--color-accent)', letterSpacing: '-1px', lineHeight: 1.1 }}>
              {fmt(primaryDisplay)}
            </div>
            {obligationReserved > 0 && (
              <div style={{ fontSize: '0.8rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
                Available after obligations:{' '}
                <strong style={{ color: primaryDisplay - obligationReserved >= 0 ? 'var(--color-text)' : 'var(--color-negative)' }}>
                  {fmt(primaryDisplay - obligationReserved)}
                </strong>
                <span style={{ fontSize: '0.7rem', marginLeft: '0.3rem' }}>({fmt(obligationReserved)} earmarked)</span>
              </div>
            )}
            {otherCurrencies.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.35rem' }}>
                {otherCurrencies.map(([currency, amount]) => (
                  <span key={currency} style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-text)', opacity: 0.75 }}>
                    {fmt(amount, currency)}
                  </span>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.4rem' }}>
              <span style={{ fontSize: '0.78rem', color: 'var(--color-positive)', fontWeight: 600 }}>
                ● {accounts.length} account{accounts.length !== 1 ? 's' : ''} · {portfolios.length} portfolio{portfolios.length !== 1 ? 's' : ''}
              </span>
            </div>
          </div>
          <ForecastChart points={forecastPoints} period={forecastPeriod} onPeriod={setForecastPeriod} />
        </Card>

        {/* Accounts strip */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-text)' }}>Accounts &amp; Wallets</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/accounts')}>View All →</Button>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', overflowX: 'auto', paddingBottom: '0.25rem' }}>
            {accounts.map((acc) => (
              <div
                key={acc.id}
                onClick={() => navigate('/accounts')}
                style={{
                  background: 'var(--color-surface)', border: '1px solid var(--color-border)',
                  borderRadius: '0.625rem', padding: '1rem', minWidth: 160, flexShrink: 0,
                  cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '0.5rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--color-text)' }}>
                    {acc.label ?? acc.bankName}
                  </span>
                  <Badge variant="positive" style={{ fontSize: '0.6rem' }}>✓</Badge>
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--color-muted)' }}>
                  {acc.iban.slice(-4).padStart(8, '•')}
                </div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-accent)' }}>
                  {fmt(acc.balance, acc.currency)}
                </div>
              </div>
            ))}

            {/* Portfolio wallets */}
            {portfolios.filter((p) => p.type === 'crypto').map((p) => (
              <div
                key={p.id}
                onClick={() => navigate('/portfolio')}
                style={{
                  background: 'var(--color-surface)', border: '1px dashed var(--color-border)',
                  borderRadius: '0.625rem', padding: '1rem', minWidth: 160, flexShrink: 0,
                  cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '0.5rem',
                }}
              >
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--color-text)' }}>{p.name}</span>
                <div style={{ fontSize: '0.7rem', color: 'var(--color-muted)' }}>{p.platform}</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-text)' }}>
                  {fmt(p.totalValue, p.currency)}
                </div>
              </div>
            ))}

            <div
              onClick={() => navigate('/accounts')}
              style={{
                background: 'var(--color-surface)', border: '1px dashed var(--color-border)',
                borderRadius: '0.625rem', padding: '1rem', minWidth: 120, flexShrink: 0,
                cursor: 'pointer', display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: 'var(--color-muted)',
              }}
            >
              <span style={{ fontSize: '1.5rem' }}>+</span>
              <span style={{ fontSize: '0.75rem' }}>Add Account</span>
            </div>
          </div>
        </div>

        {/* Asset Allocation + Top Performers */}
        <div className="dashboard-asset-grid">
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-text)' }}>Asset Allocation</h3>
              <Button variant="ghost" size="sm" onClick={() => navigate('/portfolio')}>→</Button>
            </div>
            <DonutChart portfolios={portfolios} />
            {portfolios.length > 0 && (
              <div style={{ marginTop: '0.75rem', fontSize: '0.72rem', color: 'var(--color-muted)', textAlign: 'center' }}>
                Total: <strong style={{ color: 'var(--color-text)' }}>{fmt(portfolios.reduce((s, p) => s + p.totalValue, 0))}</strong>
              </div>
            )}
          </Card>

          <Card>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-text)' }}>Holdings</h3>
              <Button variant="ghost" size="sm" onClick={() => navigate('/portfolio')}>→</Button>
            </div>
            <TopPerformers assets={allAssets} />
          </Card>
        </div>

      </div>

      {/* ── RIGHT SIDEBAR ─────────────────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

        {/* AI Widget */}
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '1rem' }}>✦</span>
            <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text)' }}>OmniFin AI</span>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--color-muted)', marginBottom: '0.75rem', lineHeight: 1.5, fontStyle: 'italic' }}>
            "Ask me anything about your finances — I can add expenses, set goals, or give you a risk assessment."
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '0.75rem' }}>
            {['Add €30 gym subscription', 'Show my portfolio risk', 'Project year-end savings'].map((q) => (
              <button
                key={q}
                onClick={() => navigate('/agent')}
                style={{
                  textAlign: 'left', padding: '0.4rem 0.6rem',
                  background: 'var(--color-bg)', border: '1px solid var(--color-border)',
                  borderRadius: '0.375rem', fontSize: '0.78rem', color: 'var(--color-muted)',
                  cursor: 'pointer', fontFamily: 'inherit',
                }}
              >
                {q}
              </button>
            ))}
          </div>
          <Button variant="primary" size="sm" style={{ width: '100%' }} onClick={() => navigate('/agent')}>
            Ask AI anything →
          </Button>
        </Card>

        {/* Financial Goals */}
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-text)' }}>Financial Goals</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/goals')}>View →</Button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {goals.length === 0
              ? <span style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>No goals set yet</span>
              : goals.slice(0, 3).map((g) => <GoalBar key={g.id} goal={g} />)
            }
          </div>
        </Card>

        {/* Export Report shortcut */}
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.6rem' }}>
            <span style={{ fontSize: '1rem' }}>📄</span>
            <span style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--color-text)' }}>Financial Report</span>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--color-muted)', marginBottom: '0.75rem', lineHeight: 1.5 }}>
            Export your complete financial profile as a PDF or CSV report.
          </p>
          <Button variant="secondary" size="sm" style={{ width: '100%' }} onClick={() => navigate('/export')}>
            Export Report →
          </Button>
        </Card>

        {/* Latest News */}
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-text)' }}>Latest For You</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/news')}>View →</Button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {newsArticles.length === 0
              ? <span style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>No news available</span>
              : newsArticles.slice(0, 2).map((a) => <NewsSnippet key={a.id} article={a} />)
            }
          </div>
        </Card>

      </div>
    </div>
  )
}
