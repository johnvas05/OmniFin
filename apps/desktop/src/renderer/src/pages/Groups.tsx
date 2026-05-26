import { useState } from 'react'
import { useGroups } from '../hooks/useGroups'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Input from '../components/ui/Input'
import Modal from '../components/ui/Modal'
import Select from '../components/ui/Select'
import Spinner from '../components/ui/Spinner'
import Badge from '../components/ui/Badge'
import GroupBalanceCard from '../components/domain/GroupBalanceCard'
import ExpenseRow from '../components/domain/ExpenseRow'

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR' }).format(amount)
}

// ── Create Group Modal ──────────────────────────────────────────────────────
function CreateGroupModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean
  onClose: () => void
  onCreate: (name: string, description: string) => void
}) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [error, setError] = useState('')

  function handleSubmit() {
    if (!name.trim()) { setError('Group name is required'); return }
    onCreate(name.trim(), desc.trim())
    setName('')
    setDesc('')
    setError('')
  }

  return (
    <Modal open={open} onClose={onClose} title="Create Group" width={420}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <Input
          label="Group Name"
          placeholder="e.g. Apartment Rent, Crete Trip"
          value={name}
          onChange={(e) => { setName(e.target.value); setError('') }}
          error={error}
          autoFocus
        />
        <Input
          label="Description (optional)"
          placeholder="What is this group for?"
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
        />
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.75rem' }}>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={handleSubmit}>Create Group</Button>
      </div>
    </Modal>
  )
}

// ── Add Member Modal ────────────────────────────────────────────────────────
function AddMemberModal({
  open,
  onClose,
  onAdd,
}: {
  open: boolean
  onClose: () => void
  onAdd: (name: string, isDummy: boolean) => void
}) {
  const [name, setName] = useState('')
  const [isDummy, setIsDummy] = useState(false)
  const [error, setError] = useState('')

  function handleSubmit() {
    if (!name.trim()) { setError('Name is required'); return }
    onAdd(name.trim(), isDummy)
    setName('')
    setIsDummy(false)
    setError('')
  }

  return (
    <Modal open={open} onClose={onClose} title="Add Member" width={380}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <Input
          label="Member Name"
          placeholder="e.g. Alice, Bob"
          value={name}
          onChange={(e) => { setName(e.target.value); setError('') }}
          error={error}
          autoFocus
        />
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.85rem',
            color: 'var(--color-text)',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={isDummy}
            onChange={(e) => setIsDummy(e.target.checked)}
            style={{ accentColor: 'var(--color-accent)', width: '1rem', height: '1rem' }}
          />
          Dummy member (can owe but cannot pay via app)
        </label>
        <div style={{ padding: '0.5rem 0.75rem', background: 'rgba(0,200,150,0.06)', borderRadius: '0.375rem', fontSize: '0.78rem', color: 'var(--color-muted)', borderLeft: '3px solid var(--color-accent)' }}>
          Dummy members are useful for people without an OmniFin account (e.g. friends, family).
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.75rem' }}>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={handleSubmit}>Add Member</Button>
      </div>
    </Modal>
  )
}

// ── Add Expense Modal ───────────────────────────────────────────────────────
function AddExpenseModal({
  open,
  onClose,
  onAdd,
  members,
}: {
  open: boolean
  onClose: () => void
  onAdd: (paidById: string, amount: number, description: string, splitAmong: string[]) => void
  members: Array<{ id: string; name: string }>
}) {
  const [paidBy, setPaidBy] = useState('')
  const [amount, setAmount] = useState('')
  const [desc, setDesc] = useState('')
  const [splitIds, setSplitIds] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})

  function toggleSplit(memberId: string) {
    setSplitIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    )
  }

  function selectAllSplit() {
    setSplitIds(members.map((m) => m.id))
  }

  function handleSubmit() {
    const errs: Record<string, string> = {}
    if (!paidBy) errs['paidBy'] = 'Select who paid'
    if (!amount || parseFloat(amount) <= 0) errs['amount'] = 'Amount must be positive'
    if (!desc.trim()) errs['desc'] = 'Description is required'
    if (splitIds.length === 0) errs['split'] = 'Select at least one member'
    if (Object.keys(errs).length > 0) { setErrors(errs); return }

    onAdd(paidBy, parseFloat(amount), desc.trim(), splitIds)
    setPaidBy('')
    setAmount('')
    setDesc('')
    setSplitIds([])
    setErrors({})
  }

  return (
    <Modal open={open} onClose={onClose} title="Add Expense" width={440}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <Select
          label="Paid by"
          value={paidBy}
          onChange={setPaidBy}
          options={members.map((m) => ({ value: m.id, label: m.name }))}
          placeholder="Who paid?"
          error={errors['paidBy']}
        />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <Input
            label="Amount (€)"
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
            value={amount}
            onChange={(e) => { setAmount(e.target.value); setErrors((v) => ({ ...v, amount: '' })) }}
            error={errors['amount']}
          />
          <Input
            label="Description"
            placeholder="e.g. Dinner, Rent"
            value={desc}
            onChange={(e) => { setDesc(e.target.value); setErrors((v) => ({ ...v, desc: '' })) }}
            error={errors['desc']}
          />
        </div>

        {/* Split among */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-muted)' }}>Split among</label>
            <button
              onClick={selectAllSplit}
              style={{ background: 'none', border: 'none', color: 'var(--color-accent)', fontSize: '0.75rem', cursor: 'pointer', fontFamily: 'inherit' }}
            >
              Select all
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {members.map((m) => {
              const selected = splitIds.includes(m.id)
              return (
                <button
                  key={m.id}
                  onClick={() => toggleSplit(m.id)}
                  style={{
                    padding: '0.35rem 0.75rem',
                    borderRadius: '9999px',
                    border: `1.5px solid ${selected ? 'var(--color-accent)' : 'var(--color-border)'}`,
                    background: selected ? 'rgba(0,200,150,0.12)' : 'transparent',
                    color: selected ? 'var(--color-accent)' : 'var(--color-muted)',
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontWeight: selected ? 600 : 400,
                    transition: 'all 0.15s',
                  }}
                >
                  {selected ? '✓ ' : ''}{m.name}
                </button>
              )
            })}
          </div>
          {errors['split'] && (
            <span style={{ fontSize: '0.75rem', color: 'var(--color-danger)', marginTop: '0.25rem' }}>{errors['split']}</span>
          )}
          {splitIds.length > 0 && amount && parseFloat(amount) > 0 && (
            <div style={{ marginTop: '0.4rem', fontSize: '0.78rem', color: 'var(--color-muted)' }}>
              {formatCurrency(parseFloat(amount) / splitIds.length)} per person
            </div>
          )}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.75rem' }}>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={handleSubmit}>Add Expense</Button>
      </div>
    </Modal>
  )
}

// ── Link Transaction Modal ──────────────────────────────────────────────────
function LinkTransactionModal({
  open,
  onClose,
  onLink,
  members,
}: {
  open: boolean
  onClose: () => void
  onLink: (transactionId: string, memberIds: string[]) => void
  members: Array<{ id: string; name: string }>
}) {
  const [accountId, setAccountId] = useState('')
  const [transactions, setTransactions] = useState<Array<{ id: string; merchant: string; amount: number; date: Date }>>([])
  const [selectedTxId, setSelectedTxId] = useState('')
  const [splitIds, setSplitIds] = useState<string[]>([])
  const [loadingTx, setLoadingTx] = useState(false)

  async function loadTransactions() {
    if (!accountId) return
    setLoadingTx(true)
    try {
      const txs = await window.api['bank:transactions'](accountId)
      setTransactions(txs.map((t) => ({
        id: t.id,
        merchant: t.merchant,
        amount: t.amount,
        date: new Date(t.date as unknown as string),
      })))
    } catch (err) {
      console.error(err)
    } finally {
      setLoadingTx(false)
    }
  }

  function toggleSplit(memberId: string) {
    setSplitIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    )
  }

  function handleSubmit() {
    if (!selectedTxId || splitIds.length === 0) return
    onLink(selectedTxId, splitIds)
    setAccountId('')
    setTransactions([])
    setSelectedTxId('')
    setSplitIds([])
  }

  return (
    <Modal open={open} onClose={onClose} title="Link Bank Transaction" width={520}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
          <Input
            label="Account ID"
            placeholder="Enter account ID"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            style={{ flex: 1 }}
          />
          <Button variant="secondary" onClick={loadTransactions} disabled={!accountId || loadingTx}>
            {loadingTx ? '⏳' : 'Load'}
          </Button>
        </div>

        {transactions.length > 0 && (
          <div style={{ maxHeight: '10rem', overflowY: 'auto', border: '1px solid var(--color-border)', borderRadius: '0.375rem' }}>
            {transactions.map((tx) => (
              <button
                key={tx.id}
                onClick={() => setSelectedTxId(tx.id)}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  width: '100%',
                  padding: '0.5rem 0.75rem',
                  border: 'none',
                  borderBottom: '1px solid var(--color-border)',
                  background: selectedTxId === tx.id ? 'rgba(0,200,150,0.08)' : 'transparent',
                  color: 'var(--color-text)',
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  textAlign: 'left',
                }}
              >
                <span>{tx.merchant}</span>
                <span style={{ color: 'var(--color-muted)' }}>{formatCurrency(tx.amount)}</span>
              </button>
            ))}
          </div>
        )}

        {selectedTxId && (
          <div>
            <label style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-muted)', marginBottom: '0.4rem', display: 'block' }}>
              Split among
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {members.map((m) => {
                const sel = splitIds.includes(m.id)
                return (
                  <button
                    key={m.id}
                    onClick={() => toggleSplit(m.id)}
                    style={{
                      padding: '0.35rem 0.75rem',
                      borderRadius: '9999px',
                      border: `1.5px solid ${sel ? 'var(--color-accent)' : 'var(--color-border)'}`,
                      background: sel ? 'rgba(0,200,150,0.12)' : 'transparent',
                      color: sel ? 'var(--color-accent)' : 'var(--color-muted)',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    {sel ? '✓ ' : ''}{m.name}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.75rem' }}>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={!selectedTxId || splitIds.length === 0} onClick={handleSubmit}>
          Link Transaction
        </Button>
      </div>
    </Modal>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// ── Main Groups Page ─────────────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════════════
export default function Groups(): React.JSX.Element {
  const {
    groups, isLoading, selectedGroupId,
    members, expenses, balances,
    createGroup, deleteGroup,
    addMember, addExpense,
    loadGroupDetail, linkTransaction,
  } = useGroups()

  const [showCreateGroup, setShowCreateGroup] = useState(false)
  const [showAddMember, setShowAddMember]     = useState(false)
  const [showAddExpense, setShowAddExpense]   = useState(false)
  const [showLinkTx, setShowLinkTx]           = useState(false)
  const [confirmDelete, setConfirmDelete]     = useState<string | null>(null)

  const selectedGroup = groups.find((g) => g.id === selectedGroupId)

  // ── Handlers ──────────────────────────────────────────────────────────────
  async function handleCreateGroup(name: string, description: string) {
    const g = await createGroup({ name, description })
    setShowCreateGroup(false)
    loadGroupDetail(g.id)
  }

  async function handleAddMember(name: string, isDummy: boolean) {
    if (!selectedGroupId) return
    await addMember(selectedGroupId, name, isDummy)
    setShowAddMember(false)
  }

  async function handleAddExpense(paidById: string, amount: number, description: string, splitAmong: string[]) {
    if (!selectedGroupId) return
    await addExpense({
      groupId: selectedGroupId,
      paidById,
      amount,
      currency: 'EUR',
      description,
      splitAmong,
    })
    setShowAddExpense(false)
  }

  async function handleLinkTx(transactionId: string, memberIds: string[]) {
    if (!selectedGroupId) return
    await linkTransaction(selectedGroupId, transactionId, memberIds)
    setShowLinkTx(false)
  }

  async function handleDeleteGroup(groupId: string) {
    await deleteGroup(groupId)
    setConfirmDelete(null)
  }

  // ── Computed totals ───────────────────────────────────────────────────────
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* ── Page header ─────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontWeight: 700, fontSize: '1.4rem', color: 'var(--color-text)' }}>
            Expense Groups
          </h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
            Split costs with friends, roommates, or travel groups
          </p>
        </div>
        <Button variant="primary" onClick={() => setShowCreateGroup(true)}>+ New Group</Button>
      </div>

      {/* ── Loading state ────────────────────────────────────────────── */}
      {isLoading && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <Spinner size={32} />
        </div>
      )}

      {/* ── Empty state ──────────────────────────────────────────────── */}
      {!isLoading && groups.length === 0 && (
        <Card>
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-muted)' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>👥</div>
            <div style={{ fontWeight: 600, marginBottom: '0.4rem', color: 'var(--color-text)' }}>No expense groups yet</div>
            <div style={{ fontSize: '0.85rem', marginBottom: '1rem' }}>Create a group to start splitting expenses</div>
            <Button variant="primary" onClick={() => setShowCreateGroup(true)}>Create Group</Button>
          </div>
        </Card>
      )}

      {/* ── Main layout: group list + detail ─────────────────────────── */}
      {!isLoading && groups.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: '1.25rem', minHeight: '24rem' }}>

          {/* ── Group sidebar ─────────────────────────────────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {groups.map((g) => (
              <button
                key={g.id}
                onClick={() => loadGroupDetail(g.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.2rem',
                  padding: '0.75rem 1rem',
                  borderRadius: '0.5rem',
                  border: `1.5px solid ${selectedGroupId === g.id ? 'var(--color-accent)' : 'var(--color-border)'}`,
                  background: selectedGroupId === g.id ? 'rgba(0,200,150,0.06)' : 'var(--color-surface)',
                  color: 'var(--color-text)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontFamily: 'inherit',
                  transition: 'border-color 0.15s, background 0.15s',
                  position: 'relative',
                }}
              >
                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{g.name}</span>
                {g.description && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-muted)', lineHeight: 1.3 }}>
                    {g.description}
                  </span>
                )}
                {/* Delete button (small corner X) */}
                <button
                  onClick={(e) => { e.stopPropagation(); setConfirmDelete(g.id) }}
                  style={{
                    position: 'absolute',
                    top: '0.4rem',
                    right: '0.5rem',
                    background: 'none',
                    border: 'none',
                    color: 'var(--color-muted)',
                    cursor: 'pointer',
                    fontSize: '0.7rem',
                    fontFamily: 'inherit',
                    opacity: 0.5,
                  }}
                >
                  ✕
                </button>
              </button>
            ))}
          </div>

          {/* ── Group detail panel ────────────────────────────────────── */}
          {selectedGroup ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

              {/* Group header */}
              <Card>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div>
                    <h2 style={{ fontWeight: 700, fontSize: '1.15rem', color: 'var(--color-text)' }}>
                      {selectedGroup.name}
                    </h2>
                    {selectedGroup.description && (
                      <p style={{ fontSize: '0.8rem', color: 'var(--color-muted)', marginTop: '0.15rem' }}>
                        {selectedGroup.description}
                      </p>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)' }}>Members</div>
                      <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--color-text)' }}>{members.length}</div>
                    </div>
                    <div style={{ height: '2rem', width: '1px', background: 'var(--color-border)' }} />
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)' }}>Total</div>
                      <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--color-accent)' }}>
                        {formatCurrency(totalExpenses)}
                      </div>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Members */}
              <Card
                title="Members"
                actions={
                  <Button variant="ghost" size="sm" onClick={() => setShowAddMember(true)}>+ Add</Button>
                }
              >
                {members.length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--color-muted)', fontSize: '0.85rem', padding: '0.5rem 0' }}>
                    No members yet. Add members to start splitting expenses.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {members.map((m) => (
                      <Badge key={m.id} variant={m.isDummy ? 'warning' : 'accent'}>
                        {m.name}
                        {m.isDummy && (
                          <span style={{ marginLeft: '0.3rem', opacity: 0.7 }}>👤</span>
                        )}
                      </Badge>
                    ))}
                  </div>
                )}
              </Card>

              {/* Expenses */}
              <Card
                title="Expenses"
                actions={
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    <Button variant="ghost" size="sm" onClick={() => setShowLinkTx(true)}>🔗 Link Tx</Button>
                    <Button variant="ghost" size="sm" onClick={() => setShowAddExpense(true)}>+ Add</Button>
                  </div>
                }
              >
                {expenses.length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--color-muted)', fontSize: '0.85rem', padding: '0.5rem 0' }}>
                    No expenses yet. Add an expense or link a bank transaction.
                  </div>
                ) : (
                  <div style={{ marginLeft: '-1.25rem', marginRight: '-1.25rem', marginBottom: '-1.25rem' }}>
                    {expenses.map((exp) => (
                      <ExpenseRow key={exp.id} expense={exp} members={members} />
                    ))}
                  </div>
                )}
              </Card>

              {/* Balances */}
              <Card title="Balances — Who Owes Whom">
                {balances.length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--color-muted)', fontSize: '0.85rem', padding: '0.5rem 0' }}>
                    Add members and expenses to see balance calculations.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {balances.map((b) => (
                      <GroupBalanceCard key={b.memberId} balance={b} />
                    ))}
                  </div>
                )}
              </Card>
            </div>
          ) : (
            <Card>
              <div style={{ textAlign: 'center', padding: '3rem 2rem', color: 'var(--color-muted)' }}>
                <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>←</div>
                <div style={{ fontSize: '0.9rem' }}>Select a group to view details</div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ── Modals ───────────────────────────────────────────────────── */}
      <CreateGroupModal
        open={showCreateGroup}
        onClose={() => setShowCreateGroup(false)}
        onCreate={handleCreateGroup}
      />

      <AddMemberModal
        open={showAddMember}
        onClose={() => setShowAddMember(false)}
        onAdd={handleAddMember}
      />

      {members.length > 0 && (
        <AddExpenseModal
          open={showAddExpense}
          onClose={() => setShowAddExpense(false)}
          onAdd={handleAddExpense}
          members={members}
        />
      )}

      {members.length > 0 && (
        <LinkTransactionModal
          open={showLinkTx}
          onClose={() => setShowLinkTx(false)}
          onLink={handleLinkTx}
          members={members}
        />
      )}

      {/* ── Delete confirmation ──────────────────────────────────────── */}
      <Modal
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        title="Delete Group"
        width={360}
      >
        <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', lineHeight: 1.5 }}>
          Are you sure you want to delete this group? This will remove all members, expenses, and balance data.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
          <Button variant="secondary" onClick={() => setConfirmDelete(null)}>Cancel</Button>
          <Button variant="danger" onClick={() => confirmDelete && handleDeleteGroup(confirmDelete)}>
            Delete Group
          </Button>
        </div>
      </Modal>
    </div>
  )
}
