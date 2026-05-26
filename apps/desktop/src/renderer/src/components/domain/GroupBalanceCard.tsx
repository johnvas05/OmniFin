import Badge from '../ui/Badge'
import type { MemberBalance } from '@shared/schema'

interface GroupBalanceCardProps {
  balance: MemberBalance
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR' }).format(amount)
}

export default function GroupBalanceCard({ balance }: GroupBalanceCardProps) {
  const isPositive = balance.netBalance > 0.01
  const isNegative = balance.netBalance < -0.01
  const isSettled  = !isPositive && !isNegative

  return (
    <div
      style={{
        padding: '1rem 1.25rem',
        background: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: '0.5rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
      }}
    >
      {/* Header: name + net badge */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text)' }}>
          {balance.memberName}
        </span>
        <Badge variant={isPositive ? 'positive' : isNegative ? 'negative' : 'neutral'}>
          {isSettled
            ? 'Settled'
            : isPositive
              ? `+${formatCurrency(balance.netBalance)}`
              : formatCurrency(balance.netBalance)}
        </Badge>
      </div>

      {/* Owes list */}
      {balance.owes.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {balance.owes.map((debt, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0.35rem 0.6rem',
                background: 'rgba(239,68,68,0.06)',
                borderRadius: '0.25rem',
                fontSize: '0.8rem',
              }}
            >
              <span style={{ color: 'var(--color-muted)' }}>
                Owes <span style={{ color: 'var(--color-text)', fontWeight: 500 }}>{debt.toName}</span>
              </span>
              <span style={{ color: 'var(--color-negative)', fontWeight: 600 }}>
                {formatCurrency(debt.amount)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Is owed list */}
      {balance.isOwed.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {balance.isOwed.map((credit, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0.35rem 0.6rem',
                background: 'rgba(16,185,129,0.06)',
                borderRadius: '0.25rem',
                fontSize: '0.8rem',
              }}
            >
              <span style={{ color: 'var(--color-muted)' }}>
                Owed by <span style={{ color: 'var(--color-text)', fontWeight: 500 }}>{credit.fromName}</span>
              </span>
              <span style={{ color: 'var(--color-positive)', fontWeight: 600 }}>
                {formatCurrency(credit.amount)}
              </span>
            </div>
          ))}
        </div>
      )}

      {isSettled && balance.owes.length === 0 && balance.isOwed.length === 0 && (
        <div style={{ fontSize: '0.8rem', color: 'var(--color-muted)', textAlign: 'center', padding: '0.25rem 0' }}>
          No outstanding debts
        </div>
      )}
    </div>
  )
}
