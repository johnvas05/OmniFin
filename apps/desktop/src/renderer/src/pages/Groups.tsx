import { useState, useCallback } from 'react'
import { useGroups } from '../hooks/useGroups'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Modal from '../components/ui/Modal'
import Select from '../components/ui/Select'
import Spinner from '../components/ui/Spinner'
import Toast from '../components/ui/Toast'
import type { CreateGroupInput, AddExpenseInput, GroupExpenseDetail, MemberBalance } from '@shared/schema'

const fmt = (n: number) =>
  new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR' }).format(n)

// ── Create Group Modal ────────────────────────────────────────────────────────
function CreateGroupModal({
  open, onClose, onCreate,
}: {
  open: boolean
  onClose: () => void
  onCreate: (d: CreateGroupInput) => Promise<unknown>
}) {
  const [name,  setName]  = useState('')
  const [desc,  setDesc]  = useState('')
  const [error, setError] = useState('')
  const [saving,setSaving]= useState(false)

  const reset = () => { setName(''); setDesc(''); setError('') }

  const handleSubmit = async () => {
    if (!name.trim()) { setError('Group name is required'); return }
    setSaving(true)
    try {
      await onCreate({ name: name.trim(), description: desc.trim() || undefined })
      reset(); onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create group')
    } finally { setSaving(false) }
  }

  return (
    <Modal open={open} onClose={() => { reset(); onClose() }} title="New Group" width={420}>
      <Input label="Group Name" placeholder="e.g. Weekend Trip, Roommates" value={name} onChange={(e) => setName(e.target.value)} />
      <Input label="Description (optional)" placeholder="e.g. Split expenses for the ski trip" value={desc} onChange={(e) => setDesc(e.target.value)} />
      {error && <span style={{ fontSize: '0.8rem', color: 'var(--color-negative)' }}>{error}</span>}
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={() => { reset(); onClose() }}>Cancel</Button>
        <Button variant="primary" onClick={handleSubmit} loading={saving}>Create</Button>
      </div>
    </Modal>
  )
}

// ── Add Member Modal ──────────────────────────────────────────────────────────
function AddMemberModal({
  open, onClose, onAdd,
}: {
  open: boolean
  onClose: () => void
  onAdd: (name: string) => Promise<unknown>
}) {
  const [name,  setName]  = useState('')
  const [error, setError] = useState('')
  const [saving,setSaving]= useState(false)

  const reset = () => { setName(''); setError('') }

  const handleSubmit = async () => {
    if (!name.trim()) { setError('Name is required'); return }
    setSaving(true)
    try {
      await onAdd(name.trim())
      reset(); onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to add member')
    } finally { setSaving(false) }
  }

  return (
    <Modal open={open} onClose={() => { reset(); onClose() }} title="Add Member" width={380}>
      <Input label="Person's Name" placeholder="e.g. Alice" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSubmit()} />
      {error && <span style={{ fontSize: '0.8rem', color: 'var(--color-negative)' }}>{error}</span>}
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={() => { reset(); onClose() }}>Cancel</Button>
        <Button variant="primary" onClick={handleSubmit} loading={saving}>Add</Button>
      </div>
    </Modal>
  )
}

// ── Add Expense Modal ─────────────────────────────────────────────────────────
function AddExpenseModal({
  open, onClose, groupId, members, onAdd,
}: {
  open: boolean
  onClose: () => void
  groupId: string
  members: { id: string; name: string }[]
  onAdd: (input: AddExpenseInput) => Promise<unknown>
}) {
  const [description, setDescription] = useState('')
  const [amount,      setAmount]       = useState('')
  const [paidById,    setPaidById]     = useState('')
  const [splitAmong,  setSplitAmong]   = useState<string[]>([])
  const [error,       setError]        = useState('')
  const [saving,      setSaving]       = useState(false)

  const reset = () => {
    setDescription(''); setAmount(''); setPaidById(''); setSplitAmong([]); setError('')
  }

  const toggleSplit = (id: string) =>
    setSplitAmong((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])

  const handleSubmit = async () => {
    if (!description.trim()) { setError('Description is required'); return }
    const amt = parseFloat(amount)
    if (isNaN(amt) || amt <= 0) { setError('Enter a valid amount'); return }
    if (!paidById) { setError('Select who paid'); return }
    if (splitAmong.length === 0) { setError('Select at least one person to split with'); return }
    setSaving(true)
    try {
      await onAdd({
        groupId,
        paidById,
        amount: amt,
        currency: 'EUR',
        description: description.trim(),
        splitAmong,
        date: new Date(),
      })
      reset(); onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to add expense')
    } finally { setSaving(false) }
  }

  const memberOptions = members.map((m) => ({ value: m.id, label: m.name }))

  return (
    <Modal open={open} onClose={() => { reset(); onClose() }} title="Add Expense" width={460}>
      <Input
        label="Description"
        placeholder="e.g. Dinner, Hotel, Groceries"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <Input
        label="Amount (€)"
        type="number"
        placeholder="0.00"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      <Select
        label="Paid by"
        value={paidById}
        onChange={setPaidById}
        options={memberOptions}
        placeholder="Select person…"
      />

      <div>
        <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-muted)', marginBottom: '0.5rem' }}>
          Split among
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
          {members.map((m) => {
            const selected = splitAmong.includes(m.id)
            return (
              <button
                key={m.id}
                onClick={() => toggleSplit(m.id)}
                style={{
                  padding: '0.3rem 0.75rem',
                  borderRadius: '9999px',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  border: `1.5px solid ${selected ? 'var(--color-accent)' : 'var(--color-border)'}`,
                  background: selected ? 'rgba(0,200,150,0.1)' : 'var(--color-bg)',
                  color: selected ? 'var(--color-accent)' : 'var(--color-muted)',
                  transition: 'all 0.15s',
                }}
              >
                {selected ? '✓ ' : ''}{m.name}
              </button>
            )
          })}
          {members.length === 0 && (
            <span style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>Add members first</span>
          )}
        </div>
        {splitAmong.length > 0 && parseFloat(amount) > 0 && (
          <div style={{ marginTop: '0.5rem', fontSize: '0.78rem', color: 'var(--color-muted)' }}>
            {fmt(parseFloat(amount) / splitAmong.length)} per person
          </div>
        )}
      </div>

      {error && <span style={{ fontSize: '0.8rem', color: 'var(--color-negative)' }}>{error}</span>}
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={() => { reset(); onClose() }}>Cancel</Button>
        <Button variant="primary" onClick={handleSubmit} loading={saving}>Add Expense</Button>
      </div>
    </Modal>
  )
}

// ── Expense Row ───────────────────────────────────────────────────────────────
function ExpenseRow({ exp }: { exp: GroupExpenseDetail }) {
  return (
    <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
      <td style={{ padding: '0.6rem 0.75rem', fontSize: '0.85rem', color: 'var(--color-text)' }}>
        {exp.description}
      </td>
      <td style={{ padding: '0.6rem 0.75rem', fontSize: '0.85rem', color: 'var(--color-muted)' }}>
        {exp.paidByName}
      </td>
      <td style={{ padding: '0.6rem 0.75rem', fontSize: '0.78rem', color: 'var(--color-muted)' }}>
        {exp.splitAmong.map((s) => s.memberName).join(', ')}
      </td>
      <td style={{ padding: '0.6rem 0.75rem', fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-text)', textAlign: 'right' }}>
        {fmt(exp.amount)}
      </td>
      <td style={{ padding: '0.6rem 0.75rem', fontSize: '0.75rem', color: 'var(--color-muted)', textAlign: 'right' }}>
        {exp.date instanceof Date
          ? exp.date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
          : new Date(exp.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
      </td>
    </tr>
  )
}

// ── Balance Row ───────────────────────────────────────────────────────────────
function BalanceRow({ balance }: { balance: MemberBalance }) {
  const isOwed = balance.netBalance > 0.005
  const owes   = balance.netBalance < -0.005
  const settled= !isOwed && !owes

  return (
    <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
      <td style={{ padding: '0.6rem 0.75rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--color-text)' }}>
        {balance.memberName}
      </td>
      <td style={{ padding: '0.6rem 0.75rem', fontSize: '0.82rem', color: 'var(--color-muted)' }}>
        {balance.owes.length > 0
          ? balance.owes.map((o) => `${fmt(o.amount)} → ${o.toName}`).join(', ')
          : '—'}
      </td>
      <td style={{ padding: '0.6rem 0.75rem', fontSize: '0.82rem', color: 'var(--color-muted)' }}>
        {balance.isOwed.length > 0
          ? balance.isOwed.map((o) => `${fmt(o.amount)} ← ${o.fromName}`).join(', ')
          : '—'}
      </td>
      <td style={{
        padding: '0.6rem 0.75rem',
        fontWeight: 700,
        fontSize: '0.85rem',
        textAlign: 'right',
        color: isOwed ? 'var(--color-positive)' : owes ? 'var(--color-negative)' : 'var(--color-muted)',
      }}>
        {settled ? 'Settled' : (isOwed ? '+' : '') + fmt(balance.netBalance)}
      </td>
    </tr>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function Groups(): React.JSX.Element {
  const { groups, members, expenses, balances, isLoading, selectedGroupId, createGroup, addMember, removeMember, loadGroup, addExpense, deleteGroup } = useGroups()

  const [createGroupOpen, setCreateGroupOpen] = useState(false)
  const [addMemberOpen,   setAddMemberOpen]   = useState(false)
  const [addExpenseOpen,  setAddExpenseOpen]  = useState(false)
  const [loadingGroup,    setLoadingGroup]    = useState(false)
  const [toastMsg,        setToastMsg]        = useState<string | null>(null)

  const selectedGroup = groups.find((g) => g.id === selectedGroupId)

  const handleRemoveMember = useCallback(async (memberId: string) => {
    try {
      await removeMember(memberId)
    } catch (e) {
      setToastMsg(e instanceof Error ? e.message : 'Failed to remove member')
    }
  }, [removeMember])

  const handleSelectGroup = async (id: string) => {
    setLoadingGroup(true)
    await loadGroup(id)
    setLoadingGroup(false)
  }

  if (isLoading) {
    return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Spinner size={28} /></div>
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-text)' }}>Expense Groups</h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
            Split and track shared expenses within a group
          </p>
        </div>
        <Button variant="primary" onClick={() => setCreateGroupOpen(true)}>+ New Group</Button>
      </div>

      <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'flex-start' }}>

        {/* Group list sidebar */}
        <div style={{ width: 180, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.25rem' }}>
            Your Groups
          </div>
          {groups.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--color-muted)', fontSize: '0.85rem' }}>
              <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>👥</div>
              <p>No groups yet</p>
              <Button variant="ghost" size="sm" style={{ marginTop: '0.75rem' }} onClick={() => setCreateGroupOpen(true)}>
                Create one
              </Button>
            </div>
          ) : (
            groups.map((g) => {
              const active = g.id === selectedGroupId
              return (
                <button
                  key={g.id}
                  onClick={() => handleSelectGroup(g.id)}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.9rem',
                    borderRadius: '0.5rem',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    textAlign: 'left',
                    border: `1.5px solid ${active ? 'var(--color-accent)' : 'var(--color-border)'}`,
                    background: active ? 'rgba(0,200,150,0.08)' : 'var(--color-surface)',
                    color: active ? 'var(--color-accent)' : 'var(--color-text)',
                    fontWeight: active ? 600 : 400,
                    fontSize: '0.88rem',
                    transition: 'all 0.15s',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>{g.name}</span>
                    <button
                      onClick={(e) => { e.stopPropagation(); deleteGroup(g.id) }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted)', fontSize: '0.7rem', padding: '0 0.1rem', lineHeight: 1 }}
                    >
                      ✕
                    </button>
                  </div>
                  {g.description && (
                    <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', marginTop: '0.1rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {g.description}
                    </div>
                  )}
                </button>
              )
            })
          )}
        </div>

        {/* Group detail */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem', minWidth: 0 }}>
          {!selectedGroup ? (
            <div style={{ textAlign: 'center', padding: '4rem 1rem', color: 'var(--color-muted)' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>👈</div>
              <p style={{ fontSize: '0.95rem' }}>Select a group to view details</p>
            </div>
          ) : loadingGroup ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}><Spinner size={24} /></div>
          ) : (
            <>
              {/* Group title + actions */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-text)' }}>{selectedGroup.name}</h2>
                  {selectedGroup.description && (
                    <p style={{ fontSize: '0.8rem', color: 'var(--color-muted)', marginTop: '0.1rem' }}>{selectedGroup.description}</p>
                  )}
                </div>
                <Button variant="primary" size="sm" onClick={() => setAddExpenseOpen(true)} disabled={members.length < 2}>
                  + Add Expense
                </Button>
              </div>

              {/* Members */}
              <Card>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text)' }}>
                    Members ({members.length})
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => setAddMemberOpen(true)}>+ Add</Button>
                </div>
                {members.length === 0 ? (
                  <p style={{ fontSize: '0.82rem', color: 'var(--color-muted)' }}>No members yet — add people to start splitting expenses.</p>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {members.map((m) => (
                      <span
                        key={m.id}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.25rem 0.5rem 0.25rem 0.7rem',
                          borderRadius: '9999px',
                          background: 'rgba(0,200,150,0.08)',
                          border: '1px solid rgba(0,200,150,0.3)',
                          color: 'var(--color-accent)',
                          fontSize: '0.82rem',
                          fontWeight: 500,
                        }}
                      >
                        {m.name}
                        <button
                          onClick={() => handleRemoveMember(m.id)}
                          title={`Remove ${m.name}`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '1rem',
                            height: '1rem',
                            borderRadius: '50%',
                            border: 'none',
                            background: 'rgba(0,200,150,0.15)',
                            color: 'var(--color-accent)',
                            fontSize: '0.65rem',
                            cursor: 'pointer',
                            padding: 0,
                            lineHeight: 1,
                            transition: 'background 0.15s, color 0.15s',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'var(--color-negative)'
                            e.currentTarget.style.color = '#fff'
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'rgba(0,200,150,0.15)'
                            e.currentTarget.style.color = 'var(--color-accent)'
                          }}
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </Card>

              {/* Expense history */}
              <Card style={{ padding: 0 }}>
                <div style={{ padding: '0.9rem 1rem 0.6rem', borderBottom: '1px solid var(--color-border)', fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text)' }}>
                  Expense History
                  <span style={{ fontWeight: 400, fontSize: '0.8rem', color: 'var(--color-muted)', marginLeft: '0.5rem' }}>
                    ({expenses.length} expense{expenses.length !== 1 ? 's' : ''})
                  </span>
                </div>
                {expenses.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--color-muted)' }}>
                    <p style={{ fontSize: '0.85rem' }}>No expenses yet</p>
                    {members.length >= 2 && (
                      <Button variant="ghost" size="sm" style={{ marginTop: '0.75rem' }} onClick={() => setAddExpenseOpen(true)}>
                        Add first expense
                      </Button>
                    )}
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ background: 'var(--color-bg)' }}>
                          {['Description', 'Paid by', 'Split among', 'Amount', 'Date'].map((h, i) => (
                            <th
                              key={h}
                              style={{
                                padding: '0.5rem 0.75rem',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                color: 'var(--color-muted)',
                                textAlign: i >= 3 ? 'right' : 'left',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {[...expenses].reverse().map((exp) => (
                          <ExpenseRow key={exp.id} exp={exp} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              {/* Balance table */}
              {balances.length > 0 && (
                <Card style={{ padding: 0 }}>
                  <div style={{ padding: '0.9rem 1rem 0.6rem', borderBottom: '1px solid var(--color-border)', fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text)' }}>
                    Current Balances
                    <span style={{ fontWeight: 400, fontSize: '0.78rem', color: 'var(--color-muted)', marginLeft: '0.5rem' }}>
                      simplified debts
                    </span>
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ background: 'var(--color-bg)' }}>
                          {['Member', 'Owes', 'Is owed', 'Net balance'].map((h, i) => (
                            <th
                              key={h}
                              style={{
                                padding: '0.5rem 0.75rem',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                color: 'var(--color-muted)',
                                textAlign: i === 3 ? 'right' : 'left',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {balances.map((b) => (
                          <BalanceRow key={b.memberId} balance={b} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </>
          )}
        </div>
      </div>

      {/* Modals */}
      <CreateGroupModal
        open={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
        onCreate={createGroup}
      />
      <AddMemberModal
        open={addMemberOpen}
        onClose={() => setAddMemberOpen(false)}
        onAdd={(name) => addMember(selectedGroupId!, name)}
      />
      {selectedGroupId && (
        <AddExpenseModal
          open={addExpenseOpen}
          onClose={() => setAddExpenseOpen(false)}
          groupId={selectedGroupId}
          members={members}
          onAdd={addExpense}
        />
      )}

      {/* Toast notification */}
      {toastMsg && (
        <Toast
          message={toastMsg}
          variant="warning"
          onClose={() => setToastMsg(null)}
        />
      )}
    </div>
  )
}
