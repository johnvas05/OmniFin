import type { GroupExpense, GroupMember } from '@shared/schema'

interface ExpenseRowProps {
  expense:  GroupExpense
  members:  GroupMember[]
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR' }).format(amount)
}

function formatDate(d: Date): string {
  if (!(d instanceof Date) || isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function ExpenseRow({ expense, members }: ExpenseRowProps) {
  const payer = members.find((m) => m.id === expense.paidById)

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0.65rem 0.75rem',
        borderBottom: '1px solid var(--color-border)',
        fontSize: '0.85rem',
      }}
    >
      {/* Left: description + payer */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: 1 }}>
        <span style={{ fontWeight: 500, color: 'var(--color-text)' }}>{expense.description}</span>
        <span style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}>
          Paid by {payer?.name ?? 'Unknown'}
          {expense.transactionId && (
            <span style={{ marginLeft: '0.5rem', color: 'var(--color-accent-2)', fontStyle: 'italic' }}>
              🔗 linked
            </span>
          )}
        </span>
      </div>

      {/* Right: amount + date */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.15rem' }}>
        <span style={{ fontWeight: 600, color: 'var(--color-text)' }}>{formatCurrency(expense.amount)}</span>
        <span style={{ fontSize: '0.72rem', color: 'var(--color-muted)' }}>
          {formatDate(expense.date instanceof Date ? expense.date : new Date(expense.date as unknown as string))}
        </span>
      </div>
    </div>
  )
}
