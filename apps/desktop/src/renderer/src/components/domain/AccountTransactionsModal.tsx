import { useState } from 'react'
import type { BankAccount, Transaction } from '@shared/schema'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import Spinner from '../ui/Spinner'
import TransactionRow from './TransactionRow'
import CategoryPicker from './CategoryPicker'
import { useTransactions } from '../../hooks/useTransactions'
import { useAccountStore } from '../../stores/accountStore'

const fmt = (n: number, currency = 'EUR') =>
  new Intl.NumberFormat('el-GR', { style: 'currency', currency }).format(n)

// UC8 basic flow steps 4/5/7 — select an account, view & refresh its
// transactions, and categorize one, all from within the dashboard.
export default function AccountTransactionsModal({
  open,
  account,
  onClose,
}: {
  open:    boolean
  account: BankAccount | null
  onClose: () => void
}): React.JSX.Element | null {
  const { transactions, categories, isLoading, reload, assignCategory, confirmAutoCategory, createCategory } =
    useTransactions(account?.id ?? null)
  const { setAccounts, setTotalBalance } = useAccountStore()
  const [pickerTx,  setPickerTx]  = useState<Transaction | null>(null)
  const [syncing,   setSyncing]   = useState(false)
  const [syncError, setSyncError] = useState<string | null>(null)

  if (!account) return null

  async function handleAssign(transactionId: string, categoryId: string, bulk: boolean): Promise<void> {
    await assignCategory({ transactionId, categoryId, bulkByMerchant: bulk || undefined })
    setPickerTx(null)
  }

  function handleCreateCategory(name: string, icon: string) {
    return createCategory({ name, icon })
  }

  async function handleRefresh(): Promise<void> {
    if (!account) return
    setSyncing(true)
    setSyncError(null)
    try {
      await window.api['bank:sync'](account.id)
      await reload()
      const [accs, total] = await Promise.all([
        window.api['bank:list'](),
        window.api['bank:totalBalance'](),
      ])
      setAccounts(accs)
      setTotalBalance(total)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setSyncError(
        msg.includes('AUTH_ERROR')
          ? 'Bank session expired — reconnect this account from the dashboard, then try again.'
          : 'Could not refresh transactions. Please try again.',
      )
    } finally {
      setSyncing(false)
    }
  }

  const pending = transactions.filter((t) => t.status === 'pending' && !t.categoryId).length

  return (
    <>
      <Modal open={open && pickerTx === null} onClose={onClose} title={account.label ?? account.bankName} width={680}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
          <div>
            <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)' }}>
              {account.iban.slice(-4).padStart(8, '•')} · Balance
            </div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-accent)' }}>
              {fmt(account.balance, account.currency)}
            </div>
            {pending > 0 && (
              <div style={{ fontSize: '0.72rem', color: 'var(--color-warning)', marginTop: '0.2rem' }}>
                ⚠ {pending} transaction{pending !== 1 ? 's' : ''} need categorization
              </div>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={handleRefresh} disabled={syncing}>
            {syncing ? 'Refreshing…' : '↻ Refresh'}
          </Button>
        </div>

        {syncError && (
          <div style={{ fontSize: '0.78rem', color: 'var(--color-negative)', marginBottom: '0.75rem' }}>
            {syncError}
          </div>
        )}

        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}><Spinner size={24} /></div>
        ) : transactions.length === 0 ? (
          <div style={{ color: 'var(--color-muted)', fontSize: '0.85rem', textAlign: 'center', padding: '2rem 0' }}>
            No transactions for this account yet.
          </div>
        ) : (
          <div style={{ maxHeight: 360, overflowY: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
                  {['Date', 'Merchant', 'Category', 'Amount', ''].map((h) => (
                    <th key={h} style={{
                      padding: '0.5rem 1rem', textAlign: h === 'Amount' ? 'right' : 'left',
                      fontSize: '0.7rem', fontWeight: 600, color: 'var(--color-muted)',
                      letterSpacing: '0.05em', textTransform: 'uppercase', whiteSpace: 'nowrap',
                      position: 'sticky', top: 0, background: 'var(--color-surface)',
                    }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <TransactionRow
                    key={tx.id}
                    transaction={tx}
                    categories={categories}
                    onCategorize={setPickerTx}
                    onConfirm={confirmAutoCategory}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      <CategoryPicker
        open={pickerTx !== null}
        transaction={pickerTx}
        categories={categories}
        onAssign={handleAssign}
        onCreateCategory={handleCreateCategory}
        onClose={() => setPickerTx(null)}
      />
    </>
  )
}
