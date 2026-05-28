import type { MemberBalance } from '@shared/schema'
import Card from '../ui/Card'
import Badge from '../ui/Badge'

const fmt = (n: number) =>
  new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR' }).format(n)

interface GroupBalanceCardProps {
  balance: MemberBalance
}

export default function GroupBalanceCard({ balance }: GroupBalanceCardProps): React.JSX.Element {
  const isOwed  = balance.netBalance > 0.005
  const owes    = balance.netBalance < -0.005
  const settled = !isOwed && !owes

  return (
    <Card style={{ padding: 0 }}>
      <div style={{ padding: '1rem 1.25rem' }}>
        {/* Header row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text)' }}>
            {balance.memberName}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {settled
              ? <Badge variant="neutral">Settled</Badge>
              : isOwed
              ? <Badge variant="positive">Is owed {fmt(balance.netBalance)}</Badge>
              : <Badge variant="negative">Owes {fmt(Math.abs(balance.netBalance))}</Badge>
            }
          </div>
        </div>

        {/* Debt lines */}
        {balance.owes.length > 0 && (
          <div style={{ marginBottom: '0.5rem' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--color-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.35rem' }}>
              Owes
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              {balance.owes.map((o) => (
                <div
                  key={o.to}
                  style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}
                >
                  <span style={{ color: 'var(--color-muted)' }}>→ {o.toName}</span>
                  <span style={{ fontWeight: 600, color: 'var(--color-negative)' }}>{fmt(o.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Is-owed lines */}
        {balance.isOwed.length > 0 && (
          <div>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--color-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.35rem' }}>
              Is owed
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              {balance.isOwed.map((o) => (
                <div
                  key={o.from}
                  style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}
                >
                  <span style={{ color: 'var(--color-muted)' }}>← {o.fromName}</span>
                  <span style={{ fontWeight: 600, color: 'var(--color-positive)' }}>{fmt(o.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Net balance footer */}
        {!settled && (
          <div style={{
            marginTop: '0.75rem',
            paddingTop: '0.6rem',
            borderTop: '1px solid var(--color-border)',
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '0.82rem',
          }}>
            <span style={{ color: 'var(--color-muted)', fontWeight: 500 }}>Net balance</span>
            <span style={{
              fontWeight: 700,
              color: isOwed ? 'var(--color-positive)' : 'var(--color-negative)',
            }}>
              {isOwed ? '+' : ''}{fmt(balance.netBalance)}
            </span>
          </div>
        )}
      </div>
    </Card>
  )
}
