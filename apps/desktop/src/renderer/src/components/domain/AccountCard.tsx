import type { BankAccount } from '@shared/schema'
import Button from '../ui/Button'
import Badge from '../ui/Badge'

interface AccountCardProps {
  account: BankAccount
  onSync: (accountId: string) => Promise<void>
  onSelect: (accountId: string) => void
  onDelete: (accountId: string) => void
  isSelected: boolean
  isSyncing: boolean
}

function maskIban(iban: string): string {
  if (iban.length <= 8) return iban
  return `${iban.slice(0, 4)} •••• •••• ${iban.slice(-4)}`
}

function formatBalance(amount: number, currency: string): string {
  return new Intl.NumberFormat('el-GR', { style: 'currency', currency }).format(amount)
}

export default function AccountCard({
  account,
  onSync,
  onSelect,
  onDelete,
  isSelected,
  isSyncing,
}: AccountCardProps) {
  return (
    <div
      onClick={() => onSelect(account.id)}
      style={{
        background: 'var(--color-surface)',
        border: `1px solid ${isSelected ? 'var(--color-accent)' : 'var(--color-border)'}`,
        borderRadius: '0.625rem',
        padding: '1.25rem',
        cursor: 'pointer',
        transition: 'border-color 0.15s',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
      }}
    >
      {/* Header: bank name + currency badge + delete */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--color-text)' }}>
            {account.label ?? account.bankName}
          </div>
          {account.label && (
            <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', marginTop: '0.05rem' }}>
              {account.bankName}
            </div>
          )}
          <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.15rem' }}>
            {maskIban(account.iban)}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Badge variant="neutral">{account.currency}</Badge>
          <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onDelete(account.id) }} style={{ padding: '0.15rem 0.4rem', fontSize: '0.7rem', color: 'var(--color-muted)' }}>
            ✕
          </Button>
        </div>
      </div>

      {/* Balance */}
      <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--color-accent)', letterSpacing: '-0.5px' }}>
        {formatBalance(account.balance, account.currency)}
      </div>

      {/* Footer: sync button */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="ghost"
          size="sm"
          loading={isSyncing}
          onClick={(e) => {
            e.stopPropagation()
            onSync(account.id)
          }}
        >
          ↻ Sync
        </Button>
      </div>
    </div>
  )
}
