import { useAccounts } from '../hooks/useAccounts'
import { useAccountStore } from '../stores/accountStore'

export default function Dashboard(): React.JSX.Element {
  const { isLoading } = useAccounts()
  const { accounts, totalBalance } = useAccountStore()

  if (isLoading) {
    return <p style={{ color: 'var(--color-muted)' }}>Loading…</p>
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '1.5rem',
          maxWidth: '320px',
        }}
      >
        <p style={{ color: 'var(--color-muted)', fontSize: '0.8rem', marginBottom: '0.5rem' }}>
          TOTAL BALANCE
        </p>
        <p style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--color-accent)' }}>
          {totalBalance.toLocaleString('el-GR', { style: 'currency', currency: 'EUR' })}
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <h2 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Accounts
        </h2>
        {accounts.map((acc) => (
          <div
            key={acc.id}
            style={{
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: '8px',
              padding: '1rem 1.25rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <p style={{ fontWeight: 600, fontSize: '0.9rem' }}>{acc.bankName}</p>
              <p style={{ color: 'var(--color-muted)', fontSize: '0.75rem', marginTop: '2px' }}>{acc.iban}</p>
            </div>
            <p style={{ fontWeight: 700, color: 'var(--color-positive)' }}>
              {acc.balance.toLocaleString('el-GR', { style: 'currency', currency: acc.currency })}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
