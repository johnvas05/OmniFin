import { useState, useMemo, useEffect, useCallback } from 'react'
import { useTransactions } from '../hooks/useTransactions'
import { useAccountStore } from '../stores/accountStore'
import type { Transaction, CashTransaction, Category } from '@shared/schema'
import TransactionRow from '../components/domain/TransactionRow'
import CategoryPicker from '../components/domain/CategoryPicker'
import Button from '../components/ui/Button'
import Select from '../components/ui/Select'
import Card from '../components/ui/Card'
import Spinner from '../components/ui/Spinner'
import Badge from '../components/ui/Badge'
import Modal from '../components/ui/Modal'
import Input from '../components/ui/Input'

// ── Cash transaction helpers ─────────────────────────────────────────────────

function formatCurrency(n: number) {
  return new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR', signDisplay: 'always' }).format(n)
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('el-GR', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function toDateInputValue(d: Date): string {
  return d.toISOString().slice(0, 10)
}

// ── Add Cash Transaction Modal ───────────────────────────────────────────────

interface AddCashModalProps {
  open: boolean
  categories: Category[]
  onAdd: (amount: number, description: string, categoryId: string, date: Date) => Promise<void>
  onClose: () => void
}

function AddCashModal({ open, categories, onAdd, onClose }: AddCashModalProps) {
  const NO_CAT = '__none__'

  const [type, setType]               = useState<'expense' | 'income'>('expense')
  const [amountRaw, setAmountRaw]     = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId]   = useState(NO_CAT)
  const [dateStr, setDateStr]         = useState(toDateInputValue(new Date()))
  const [saving, setSaving]           = useState(false)
  const [amountError, setAmountError] = useState('')

  function reset() {
    setType('expense'); setAmountRaw(''); setDescription('')
    setCategoryId(NO_CAT); setDateStr(toDateInputValue(new Date()))
    setAmountError('')
  }

  function handleClose() { reset(); onClose() }

  async function handleSubmit() {
    const parsed = parseFloat(amountRaw.replace(',', '.'))
    if (!amountRaw || isNaN(parsed) || parsed <= 0) {
      setAmountError('Enter a valid positive amount')
      return
    }
    setSaving(true)
    try {
      const signed   = type === 'expense' ? -Math.abs(parsed) : Math.abs(parsed)
      const resolvedCategoryId = categoryId === NO_CAT ? '' : categoryId
      await onAdd(signed, description.trim(), resolvedCategoryId, new Date(dateStr))
      reset()
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const catOptions = [
    { value: NO_CAT, label: 'No category' },
    ...categories.map((c) => ({ value: c.id, label: `${c.icon ? c.icon + ' ' : ''}${c.name}` })),
  ]

  return (
    <Modal open={open} onClose={handleClose} title="Add Cash Transaction" width={420}>
      {/* Income / Expense toggle */}
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        {(['expense', 'income'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setType(t)}
            style={{
              flex: 1,
              padding: '0.5rem',
              borderRadius: '0.375rem',
              border: '1px solid var(--color-border)',
              background: type === t
                ? (t === 'income' ? 'rgba(0,200,150,0.15)' : 'rgba(220,50,50,0.15)')
                : 'transparent',
              color: type === t
                ? (t === 'income' ? 'var(--color-positive)' : 'var(--color-negative)')
                : 'var(--color-muted)',
              fontWeight: type === t ? 600 : 400,
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: '0.875rem',
              transition: 'all 0.15s',
            }}
          >
            {t === 'income' ? '+ Income' : '− Expense'}
          </button>
        ))}
      </div>

      <Input
        label="Amount (EUR)"
        placeholder="0.00"
        value={amountRaw}
        onChange={(e) => { setAmountRaw(e.target.value); setAmountError('') }}
        error={amountError}
        autoFocus
        inputMode="decimal"
      />

      <Input
        label="Description (optional)"
        placeholder="What was this for?"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />

      <Select
        label="Category (optional)"
        value={categoryId}
        onChange={setCategoryId}
        options={catOptions}
      />

      <Input
        label="Date"
        type="date"
        value={dateStr}
        onChange={(e) => setDateStr(e.target.value)}
      />

      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
        <Button variant="secondary" size="sm" onClick={handleClose}>Cancel</Button>
        <Button variant="primary" size="sm" loading={saving} onClick={handleSubmit}>
          Add
        </Button>
      </div>
    </Modal>
  )
}

// ── Main page ────────────────────────────────────────────────────────────────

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

  // ── Cash state ───────────────────────────────────────────────────────────
  const [cashTxs, setCashTxs]         = useState<CashTransaction[]>([])
  const [cashLoading, setCashLoading] = useState(false)
  const [addCashOpen, setAddCashOpen] = useState(false)

  const loadCash = useCallback(async () => {
    setCashLoading(true)
    try {
      const result = await window.api['cash:list']()
      setCashTxs(result.map((t) => ({
        ...t,
        date: t.date instanceof Date ? t.date : new Date(t.date as unknown as string),
      })))
    } finally {
      setCashLoading(false)
    }
  }, [])

  useEffect(() => { loadCash() }, [loadCash])

  async function handleAddCash(amount: number, description: string, categoryId: string, date: Date) {
    await window.api['cash:add']({
      amount,
      description: description || undefined,
      categoryId:  categoryId  || undefined,
      date,
    })
    await loadCash()
  }

  async function handleDeleteCash(id: string) {
    await window.api['cash:delete'](id)
    setCashTxs((prev) => prev.filter((t) => t.id !== id))
  }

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

  const cashIncome  = cashTxs.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0)
  const cashExpense = cashTxs.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0)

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

      {/* ── Cash Transactions ────────────────────────────────────────── */}
      <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
          <div>
            <h2 style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--color-text)', margin: 0 }}>
              Cash Transactions
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
              Manual entries — not linked to any account
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={() => setAddCashOpen(true)}>
            + Add
          </Button>
        </div>

        {cashLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
            <Spinner size={24} />
          </div>
        ) : cashTxs.length === 0 ? (
          <Card>
            <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--color-muted)' }}>
              <div style={{ fontSize: '1.75rem', marginBottom: '0.5rem' }}>💵</div>
              <div style={{ fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.3rem' }}>No cash transactions yet</div>
              <div style={{ fontSize: '0.82rem' }}>Add cash income or expenses that aren't tracked by your bank.</div>
            </div>
          </Card>
        ) : (
          <Card style={{ overflow: 'hidden', padding: 0 }}>
            {/* Summary badges */}
            <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <Badge variant="positive">{formatCurrency(cashIncome)}</Badge>
              <Badge variant="negative">{formatCurrency(cashExpense)}</Badge>
              <Badge variant="neutral">{cashTxs.length} entries</Badge>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
                    {['Date', 'Description', 'Category', 'Amount', ''].map((h) => (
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
                  {cashTxs.map((tx) => {
                    const category = categories.find((c) => c.id === tx.categoryId)
                    const isIncome = tx.amount > 0
                    return (
                      <tr
                        key={tx.id}
                        style={{ borderBottom: '1px solid var(--color-border)', transition: 'background 0.1s' }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLTableRowElement).style.background = 'rgba(255,255,255,0.02)' }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLTableRowElement).style.background = 'transparent' }}
                      >
                        <td style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', color: 'var(--color-muted)', whiteSpace: 'nowrap' }}>
                          {formatDate(tx.date)}
                        </td>
                        <td style={{ padding: '0.75rem 0.5rem', fontSize: '0.875rem', color: 'var(--color-text)' }}>
                          {tx.description || <span style={{ color: 'var(--color-muted)', fontStyle: 'italic' }}>No description</span>}
                        </td>
                        <td style={{ padding: '0.75rem 0.5rem' }}>
                          {category ? (
                            <Badge variant="accent">
                              {category.icon ? `${category.icon} ` : ''}{category.name}
                            </Badge>
                          ) : (
                            <Badge variant="neutral">Uncategorized</Badge>
                          )}
                        </td>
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
                          {new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR', signDisplay: 'always' }).format(tx.amount)}
                        </td>
                        <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteCash(tx.id)}
                            style={{ color: 'var(--color-danger)', borderColor: 'var(--color-danger)' }}
                          >
                            Delete
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      {/* ── Category Picker Modal ────────────────────────────────────── */}
      <CategoryPicker
        open={pickerTx !== null}
        transaction={pickerTx}
        categories={categories}
        onAssign={handleAssign}
        onCreateCategory={handleCreateCategory}
        onClose={() => setPickerTx(null)}
      />

      {/* ── Add Cash Modal ───────────────────────────────────────────── */}
      <AddCashModal
        open={addCashOpen}
        categories={categories}
        onAdd={handleAddCash}
        onClose={() => setAddCashOpen(false)}
      />
    </div>
  )
}
