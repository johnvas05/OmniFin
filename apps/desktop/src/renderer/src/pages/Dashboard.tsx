import { useNavigate } from 'react-router-dom'
import { useAccounts } from '../hooks/useAccounts'
import { useAccountStore } from '../stores/accountStore'
import Card from '../components/ui/Card'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Spinner from '../components/ui/Spinner'

// ── Liquidity forecast bar chart ──────────────────────────────────────────────
const FORECAST_BARS = [38, 52, 45, 60, 55, 70, 65, 80, 72, 85, 78, 90]

function ForecastChart() {
  return (
    <div>
      <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--color-muted)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: '0.6rem' }}>
        Liquidity Forecast (12 Months)
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px', height: '64px' }}>
        {FORECAST_BARS.map((h, i) => (
          <div key={i} style={{ flex: 1 }}>
            <div style={{
              width: '100%',
              height: `${h}%`,
              background: i < 6 ? 'var(--color-accent)' : 'rgba(0,200,150,0.35)',
              borderRadius: '3px 3px 0 0',
              minHeight: '6px',
            }} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.3rem' }}>
        <span style={{ fontSize: '0.65rem', color: 'var(--color-muted)' }}>Now</span>
        <span style={{ fontSize: '0.65rem', color: 'var(--color-muted)' }}>Projected balance: €XX,XXX</span>
      </div>
    </div>
  )
}

// ── Asset allocation donut ────────────────────────────────────────────────────
const ALLOCATION = [
  { label: 'Stocks',      pct: 55, color: 'var(--color-accent)' },
  { label: 'Real Estate', pct: 25, color: '#6366f1'             },
  { label: 'Crypto',      pct: 15, color: '#f59e0b'             },
  { label: 'Cash',        pct:  5, color: 'var(--color-muted)'  },
]

function DonutChart() {
  let cumulative = 0
  const segments = ALLOCATION.map((a) => {
    const start = cumulative
    cumulative += a.pct
    return `${a.color} ${start}% ${cumulative}%`
  })

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <div style={{ width: 80, height: 80, borderRadius: '50%', background: `conic-gradient(${segments.join(', ')})` }} />
        <div style={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 48, height: 48, borderRadius: '50%',
          background: 'var(--color-surface)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <span style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--color-muted)' }}>Total</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
        {ALLOCATION.map((a) => (
          <div key={a.label} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem' }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: a.color, flexShrink: 0 }} />
            <span style={{ color: 'var(--color-muted)' }}>{a.label}</span>
            <span style={{ fontWeight: 600, color: 'var(--color-text)', marginLeft: 'auto', paddingLeft: '0.5rem' }}>{a.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Top performers ────────────────────────────────────────────────────────────
const TOP_PERFORMERS = [
  { ticker: 'NVDA', name: 'NVIDIA Corp', sub: 'Tech & AI',    price: '$942.10',    change: '+12.4%', up: true  },
  { ticker: 'BTC',  name: 'Bitcoin',     sub: 'Crypto',        price: '$68,240.00', change: '+8.2%',  up: true  },
  { ticker: 'AAPL', name: 'Apple Inc.',  sub: 'Consumer Tech', price: '$189.45',    change: '-0.8%',  up: false },
]

function TopPerformers() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      {TOP_PERFORMERS.map((p) => (
        <div key={p.ticker} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.4rem 0', borderBottom: '1px solid var(--color-border)' }}>
          <div style={{
            width: 32, height: 32, borderRadius: '6px',
            background: 'var(--color-bg)', border: '1px solid var(--color-border)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '0.6rem', fontWeight: 700, color: 'var(--color-accent)', flexShrink: 0,
          }}>
            {p.ticker}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text)' }}>{p.name}</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--color-muted)' }}>{p.sub}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text)' }}>{p.price}</div>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: p.up ? 'var(--color-positive)' : 'var(--color-negative)' }}>{p.change}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Financial goals ───────────────────────────────────────────────────────────
const GOALS = [
  { name: 'Eating Out',   pct: 80, sub: '$820 of $400/month limit', over: true  },
  { name: 'New Car Fund', pct: 45, sub: '$6,504 of $500K toward',   over: false },
]

function GoalBar({ goal }: { goal: typeof GOALS[0] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
        <span style={{ fontWeight: 600, color: 'var(--color-text)' }}>{goal.name}</span>
        <span style={{ fontWeight: 700, color: goal.over ? 'var(--color-negative)' : 'var(--color-accent)' }}>{goal.pct}%</span>
      </div>
      <div style={{ height: 6, borderRadius: 9999, background: 'var(--color-border)', overflow: 'hidden' }}>
        <div style={{
          height: '100%', width: `${Math.min(goal.pct, 100)}%`, borderRadius: 9999,
          background: goal.over ? 'var(--color-negative)' : 'var(--color-accent)',
          transition: 'width 0.4s',
        }} />
      </div>
      <div style={{ fontSize: '0.7rem', color: 'var(--color-muted)' }}>{goal.sub}</div>
    </div>
  )
}

// ── News items ────────────────────────────────────────────────────────────────
const NEWS_ITEMS = [
  { tag: 'STOCK MARKET', title: 'Tech Stocks Rise Amid New AI Regulation Rumors', reason: 'Based on your NVDA holdings' },
  { tag: 'CRYPTO NEWS',  title: 'Bitcoin ETF Inflows Hit Record High for Q2',     reason: 'Relevant to your BTC status'  },
]

// ── Dashboard ──────────────────────────────────────────────────────────────────
export default function Dashboard(): React.JSX.Element {
  const navigate = useNavigate()
  const { isLoading } = useAccounts()
  const { accounts, totalBalance } = useAccountStore()

  const formatCurrency = (n: number, currency = 'EUR') =>
    new Intl.NumberFormat('el-GR', { style: 'currency', currency }).format(n)

  if (isLoading) {
    return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Spinner size={32} /></div>
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: '1.5rem', alignItems: 'start' }}>

      {/* ── LEFT COLUMN ──────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

        {/* ── Net Worth + Forecast ──────────────────────────────────────── */}
        <Card>
          <div style={{ marginBottom: '1rem' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--color-muted)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: '0.3rem' }}>
              Total Net Worth
            </div>
            <div style={{ fontSize: '2.2rem', fontWeight: 700, color: 'var(--color-accent)', letterSpacing: '-1px', marginBottom: '0.4rem' }}>
              {formatCurrency(totalBalance)}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.78rem', color: 'var(--color-positive)', fontWeight: 600 }}>▲ +4.2%</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}>vs last month</span>
            </div>
          </div>
          <ForecastChart />
        </Card>

        {/* ── Accounts & Wallets ────────────────────────────────────────── */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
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
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--color-text)' }}>{acc.label ?? acc.bankName}</span>
                  <Badge variant="positive" style={{ fontSize: '0.6rem' }}>✓ synced</Badge>
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--color-muted)' }}>
                  {acc.iban.slice(-4).padStart(acc.iban.length, '•').slice(-8)}
                </div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-accent)' }}>
                  {formatCurrency(acc.balance, acc.currency)}
                </div>
              </div>
            ))}

            {/* Wallet card — wired up by the Portfolio team (UC2) */}
            <div style={{
              background: 'var(--color-surface)', border: '1px dashed var(--color-border)',
              borderRadius: '0.625rem', padding: '1rem', minWidth: 160, flexShrink: 0,
              display: 'flex', flexDirection: 'column', gap: '0.5rem', opacity: 0.7,
            }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--color-text)' }}>Metamask</span>
              <div style={{ fontSize: '0.7rem', color: 'var(--color-muted)' }}>0x4f…3a9c</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-text)' }}>14.82 ETH</div>
            </div>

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

        {/* ── Asset Allocation + Top Performers ────────────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <Card>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-text)', marginBottom: '1rem' }}>Asset Allocation</h3>
            <DonutChart />
            <div style={{ marginTop: '0.75rem', fontSize: '0.72rem', color: 'var(--color-muted)', textAlign: 'center' }}>
              Total: <strong style={{ color: 'var(--color-text)' }}>$1.4M</strong>
            </div>
          </Card>

          <Card>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-text)', marginBottom: '0.75rem' }}>Top Performers</h3>
            <TopPerformers />
          </Card>
        </div>

      </div>

      {/* ── RIGHT SIDEBAR ─────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

        {/* ── AI Widget ────────────────────────────────────────────────── */}
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '1rem' }}>✦</span>
            <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text)' }}>OmniFin AI</span>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--color-muted)', marginBottom: '0.75rem', lineHeight: 1.5, fontStyle: 'italic' }}>
            "Your crypto exposure has increased by 12% this week. Would you like to see a risk assessment?"
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '0.75rem' }}>
            {['Add $30 gym sub', 'Show my crypto risk', 'Project year-end tax'].map((q) => (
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

        {/* ── Financial Goals ───────────────────────────────────────────── */}
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-text)' }}>Financial Goals</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/goals')}>View →</Button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {GOALS.map((g) => <GoalBar key={g.name} goal={g} />)}
          </div>
        </Card>

        {/* ── Group Expense ─────────────────────────────────────────────── */}
        <Card>
          <div style={{ marginBottom: '0.6rem' }}>
            <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--color-text)' }}>Apartment Rent 2024</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)' }}>3 members active</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '0.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
              <span style={{ color: 'var(--color-muted)' }}>You are owed</span>
              <span style={{ fontWeight: 700, color: 'var(--color-positive)' }}>+$124.50</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
              <span style={{ color: 'var(--color-muted)' }}>Due this week</span>
              <span style={{ fontWeight: 700, color: 'var(--color-text)' }}>$1,200.00</span>
            </div>
          </div>
          <Button variant="secondary" size="sm" style={{ width: '100%' }} onClick={() => navigate('/groups')}>
            View Group →
          </Button>
        </Card>

        {/* ── News ─────────────────────────────────────────────────────── */}
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-text)' }}>Latest For You</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/news')}>View →</Button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {NEWS_ITEMS.map((n) => (
              <div key={n.title} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', paddingBottom: '0.6rem', borderBottom: '1px solid var(--color-border)' }}>
                <span style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--color-accent)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>{n.tag}</span>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text)', lineHeight: 1.35 }}>{n.title}</span>
                <span style={{ fontSize: '0.7rem', color: 'var(--color-muted)', fontStyle: 'italic' }}>{n.reason}</span>
              </div>
            ))}
          </div>
        </Card>

      </div>
    </div>
  )
}
