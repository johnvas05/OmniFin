import type { Transaction, Category } from '@shared/schema'
import Badge from '../ui/Badge'
import Button from '../ui/Button'

interface TransactionRowProps {
  transaction: Transaction
  categories: Category[]
  onCategorize: (transaction: Transaction) => void
  onConfirm: (transactionId: string) => Promise<void>
}

function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat('el-GR', { style: 'currency', currency, signDisplay: 'always' }).format(amount)
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('el-GR', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

export default function TransactionRow({
  transaction,
  categories,
  onCategorize,
  onConfirm,
}: TransactionRowProps) {
  const category   = categories.find((c) => c.id === transaction.categoryId)
  const isIncome   = transaction.amount > 0
  const isAutoMatch = transaction.status === 'pending' && !!transaction.categoryId
  const isPending   = transaction.status === 'pending' && !transaction.categoryId

  return (
    <tr
      style={{ borderBottom: '1px solid var(--color-border)', transition: 'background 0.1s' }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLTableRowElement).style.background = 'rgba(255,255,255,0.02)' }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLTableRowElement).style.background = 'transparent' }}
    >
      {/* Date */}
      <td style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', color: 'var(--color-muted)', whiteSpace: 'nowrap' }}>
        {formatDate(transaction.date)}
      </td>

      {/* Merchant + description */}
      <td style={{ padding: '0.75rem 0.5rem' }}>
        <div style={{ fontWeight: 500, fontSize: '0.875rem', color: 'var(--color-text)' }}>
          {transaction.merchant}
        </div>
        {transaction.description && (
          <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.1rem' }}>
            {transaction.description}
          </div>
        )}
      </td>

      {/* Category badge + confirm prompt */}
      <td style={{ padding: '0.75rem 0.5rem' }}>
        {isAutoMatch && category ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <Badge variant="warning">
              {category.icon ? `${category.icon} ` : ''}{category.name}
            </Badge>
            <button
              onClick={() => onConfirm(transaction.id)}
              style={{
                padding: '0.15rem 0.45rem',
                borderRadius: '9999px',
                border: '1px solid var(--color-accent)',
                background: 'rgba(0,200,150,0.1)',
                color: 'var(--color-accent)',
                fontSize: '0.7rem',
                cursor: 'pointer',
                fontFamily: 'inherit',
                whiteSpace: 'nowrap',
              }}
            >
              ✓ Confirm
            </button>
          </div>
        ) : isPending ? (
          <Badge variant="warning">Needs Category</Badge>
        ) : category ? (
          <Badge variant="accent">
            {category.icon ? `${category.icon} ` : ''}{category.name}
          </Badge>
        ) : (
          <Badge variant="neutral">Uncategorized</Badge>
        )}
      </td>

      {/* Amount */}
      <td
        style={{
          padding: '0.75rem 0.5rem',
          textAlign: 'right',
          fontWeight: 600,
          fontSize: '0.9rem',
          color: isIncome ? 'var(--color-positive)' : 'var(--color-negative)',
          whiteSpace: 'nowrap',
        }}
      >
        {formatAmount(transaction.amount, transaction.currency)}
      </td>

      {/* Action */}
      <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
        <Button variant="ghost" size="sm" onClick={() => onCategorize(transaction)}>
          Tag
        </Button>
      </td>
    </tr>
  )
}
