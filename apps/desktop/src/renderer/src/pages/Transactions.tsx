import { useState, useMemo } from 'react'
import { useTransactions } from '../hooks/useTransactions'
import { useAccountStore } from '../stores/accountStore'
import type { Transaction } from '@shared/schema'
import TransactionRow from '../components/domain/TransactionRow'
import CategoryPicker from '../components/domain/CategoryPicker'
import Button from '../components/ui/Button'
import Select from '../components/ui/Select'
import Card from '../components/ui/Card'
import Spinner from '../components/ui/Spinner'
import Badge from '../components/ui/Badge'

export default function Transactions(): React.JSX.Element {
  const { accounts, selectedAccountId, selectAccount } = useAccountStore()
  const {
    transactions,
    categories,
    isLoading,
    assignCategory,
    confirmAutoCategory,
    createCategory,
  } = useTransactions(selectedAccountId)

  const [pickerTx, setPickerTx]                 = useState<Transaction | null>(null)
  const [filterCategoryId, setFilterCategoryId] = useState('__all__')
  const [searchText, setSearchText]             = useState('')

  // ── Derived stats ─────────────────────────────────────────────────────────
  const pendingCount = useMemo(
    () => transactions.filter((t) => t.status === 'pending').length,
    [transactions]
  )

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      const matchCat =
        filterCategoryId === '__all__' ||
        (filterCategoryId === '__pending__' && t.status === 'pending') ||
        (filterCategoryId === '__none__' && !t.categoryId) ||
        t.categoryId === filterCategoryId
      const matchSearch =
        !searchText ||
        t.merchant.toLowerCase().includes(searchText.toLowerCase()) ||
        t.description?.toLowerCase().includes(searchText.toLowerCase())
      return matchCat && matchSearch
    })
  }, [transactions, filterCategoryId, searchText])

  const totalIncome  = filtered.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0)
  const totalExpense = filtered.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0)

  function formatCurrency(n: number) {
    return new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR', signDisplay: 'always' }).format(n)
  }

  async function handleAssign(transactionId: string, categoryId: string, bulk: boolean): Promise<void> {
    await assignCategory({ transactionId, categoryId, bulkByMerchant: bulk || undefined })
  }

  async function handleCreateCategory(name: string, icon: string) {
    return createCategory({ name, icon: icon || undefined })
  }

  const accountOptions = accounts.map((a) => ({
    value: a.id,
    label: a.label ? `${a.label} (${a.iban.slice(-4)})` : `${a.bankName} (${a.iban.slice(-4)})`,
  }))

  const categoryFilterOptions = [
    { value: '__all__',     label: 'All transactions' },
    { value: '__pending__', label: '⚠ Needs attention' },
    { value: '__none__',    label: 'Uncategorized' },
    ...categories.map((c) => ({ value: c.id, label: `${c.icon ?? ''} ${c.name}`.trim() })),
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* ── Page header ─────────────────────────────────────────────── */}
      <div>
        <h1 style={{ fontWeight: 700, fontSize: '1.4rem', color: 'var(--color-text)' }}>
          Transactions
        </h1>
        <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
          Review and categorize your transaction history
        </p>
      </div>

      {/* ── Account selector ────────────────────────────────────────── */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ flex: '0 0 260px' }}>
            <Select
              label="Account"
              value={selectedAccountId ?? ''}
              onChange={selectAccount}
              options={accountOptions}
              placeholder={accounts.length === 0 ? 'No accounts connected' : 'Select account…'}
            />
          </div>

          {selectedAccountId && !isLoading && (
            <div style={{ marginTop: '1.1rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <Badge variant="positive">{formatCurrency(totalIncome)}</Badge>
              <Badge variant="negative">{formatCurrency(totalExpense)}</Badge>
              <Badge variant="neutral">{filtered.length} transactions</Badge>
              {pendingCount > 0 && (
                <button
                  onClick={() => setFilterCategoryId('__pending__')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  <Badge variant="warning">{pendingCount} need attention</Badge>
                </button>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* ── Filters row ─────────────────────────────────────────────── */}
      {selectedAccountId && (
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 200px' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-muted)', display: 'block', marginBottom: '0.3rem' }}>
              Search
            </label>
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Merchant or description…"
              style={{
                background: 'var(--color-bg)',
                border: '1px solid var(--color-border)',
                borderRadius: '0.375rem',
                padding: '0.5rem 0.75rem',
                fontSize: '0.875rem',
                color: 'var(--color-text)',
                outline: 'none',
                width: '100%',
                fontFamily: 'inherit',
              }}
            />
          </div>

          <div style={{ flex: '0 0 240px' }}>
            <Select
              label="Filter"
              value={filterCategoryId}
              onChange={setFilterCategoryId}
              options={categoryFilterOptions}
            />
          </div>

          {(filterCategoryId !== '__all__' || searchText) && (
            <Button
              variant="ghost"
              size="sm"
              style={{ marginBottom: '0.05rem' }}
              onClick={() => { setFilterCategoryId('__all__'); setSearchText('') }}
            >
              ✕ Clear
            </Button>
          )}
        </div>
      )}

      {/* ── Transaction table ────────────────────────────────────────── */}
      {!selectedAccountId ? (
        <Card>
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-muted)' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>💳</div>
            <div style={{ fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.4rem' }}>Select an account</div>
            <div style={{ fontSize: '0.85rem' }}>Choose a bank account above to view its transactions</div>
          </div>
        </Card>
      ) : isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <Spinner size={32} />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-muted)' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>🔍</div>
            <div style={{ fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.4rem' }}>No transactions found</div>
            <div style={{ fontSize: '0.85rem' }}>
              {transactions.length === 0
                ? 'No transactions for this account yet. Try syncing.'
                : 'Try adjusting your filters.'}
            </div>
          </div>
        </Card>
      ) : (
        <Card style={{ overflow: 'hidden', padding: 0 }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
                  {['Date', 'Merchant', 'Category', 'Amount', ''].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: '0.75rem 1rem',
                        textAlign: h === 'Amount' ? 'right' : 'left',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: 'var(--color-muted)',
                        letterSpacing: '0.05em',
                        textTransform: 'uppercase',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((tx) => (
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
        </Card>
      )}

      {/* ── Footer hint ──────────────────────────────────────────────── */}
      {selectedAccountId && !isLoading && transactions.length > 0 && (
        <div style={{ fontSize: '0.78rem', color: 'var(--color-muted)', textAlign: 'center' }}>
          Transactions marked <strong>⚠ Needs attention</strong> have an auto-suggested category waiting for your confirmation.
          Click <strong>Tag</strong> to manually assign or change any category.
        </div>
      )}

      {/* ── Category Picker Modal ────────────────────────────────────── */}
      <CategoryPicker
        open={pickerTx !== null}
        transaction={pickerTx}
        categories={categories}
        onAssign={handleAssign}
        onCreateCategory={handleCreateCategory}
        onClose={() => setPickerTx(null)}
      />
    </div>
  )
}
