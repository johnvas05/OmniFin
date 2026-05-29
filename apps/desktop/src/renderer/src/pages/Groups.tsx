import { useState, useCallback, useEffect } from 'react'
import { useGroups } from '../hooks/useGroups'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Modal from '../components/ui/Modal'
import Select from '../components/ui/Select'
import Spinner from '../components/ui/Spinner'
import Toast from '../components/ui/Toast'
import type { CreateGroupInput, AddExpenseInput, GroupExpenseDetail, MemberBalance, GroupInvite, GroupInviteWithGroup, Transaction, BankAccount } from '@shared/schema'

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

// ── Invite Modal ──────────────────────────────────────────────────────────────
function InviteModal({
  open, onClose, groupId,
}: {
  open: boolean
  onClose: () => void
  groupId: string
}) {
  const [mode,           setMode]          = useState<'link' | 'userId'>('link')
  const [targetUserId,   setTargetUserId]  = useState('')
  const [lastInvite,     setLastInvite]    = useState<GroupInvite | null>(null)
  const [pendingInvites, setPendingInvites]= useState<GroupInvite[]>([])
  const [loading,        setLoading]       = useState(false)
  const [copied,         setCopied]        = useState(false)
  const [error,          setError]         = useState('')
  const [success,        setSuccess]       = useState('')

  useEffect(() => {
    if (!open) return
    window.api['group:listInvites'](groupId)
      .then(setPendingInvites)
      .catch(console.error)
  }, [open, groupId])

  const handleGenerate = async (userId?: string) => {
    setLoading(true); setError(''); setSuccess('')
    try {
      const inv = await window.api['group:createInvite'](groupId, userId)
      setLastInvite(inv)
      setPendingInvites((prev) => [inv, ...prev])
      if (userId) setSuccess(`Invite created for "${userId}"`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create invite')
    } finally { setLoading(false) }
  }

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleRevoke = async (inviteId: string) => {
    try {
      await window.api['group:revokeInvite'](inviteId)
      setPendingInvites((prev) => prev.filter((i) => i.id !== inviteId))
      if (lastInvite?.id === inviteId) setLastInvite(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to revoke invite')
    }
  }

  const switchMode = (m: 'link' | 'userId') => {
    setMode(m); setError(''); setSuccess(''); setLastInvite(null); setTargetUserId('')
  }

  const reset = () => {
    setMode('link'); setTargetUserId(''); setLastInvite(null)
    setPendingInvites([]); setError(''); setSuccess('')
  }

  const tabStyle = (active: boolean): React.CSSProperties => ({
    padding: '0.5rem 1rem',
    fontSize: '0.85rem',
    fontWeight: active ? 600 : 400,
    color: active ? 'var(--color-accent)' : 'var(--color-muted)',
    background: 'none',
    border: 'none',
    borderBottom: `2px solid ${active ? 'var(--color-accent)' : 'transparent'}`,
    cursor: 'pointer',
    fontFamily: 'inherit',
    marginBottom: '-1px',
    transition: 'color 0.15s',
  })

  return (
    <Modal open={open} onClose={() => { reset(); onClose() }} title="Invite to Group" width={480}>
      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--color-border)', marginBottom: '1.25rem' }}>
        <button style={tabStyle(mode === 'link')}   onClick={() => switchMode('link')}>🔗 Invite Link</button>
        <button style={tabStyle(mode === 'userId')} onClick={() => switchMode('userId')}>👤 By User ID</button>
      </div>

      {mode === 'link' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted)', margin: 0 }}>
            Generate a one-time invite link and share it with whoever you want to add.
          </p>
          {lastInvite ? (
            <>
              <div style={{
                display: 'flex', alignItems: 'center', gap: '0.5rem',
                padding: '0.6rem 0.85rem',
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: '0.5rem',
              }}>
                <code style={{ flex: 1, fontSize: '0.73rem', color: 'var(--color-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {lastInvite.link}
                </code>
                <Button variant="ghost" size="sm" onClick={() => handleCopy(lastInvite.link)}>
                  {copied ? '✓ Copied' : 'Copy'}
                </Button>
              </div>
              <Button variant="ghost" size="sm" onClick={() => handleGenerate()} loading={loading}>
                Generate another link
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={() => handleGenerate()} loading={loading}>
              Generate Invite Link
            </Button>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted)', margin: 0 }}>
            Enter the email or display name of the person you want to invite. They'll receive a
            notification inside the app and can accept or decline from there.
          </p>
          <Input
            label="User ID / Email"
            placeholder="e.g. alice@example.com or Alice"
            value={targetUserId}
            onChange={(e) => setTargetUserId(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && targetUserId.trim() && handleGenerate(targetUserId.trim())}
          />
          <Button
            variant="primary"
            onClick={() => targetUserId.trim() && handleGenerate(targetUserId.trim())}
            loading={loading}
          >
            Send Invite
          </Button>
          {success && (
            <div style={{
              padding: '0.65rem 0.85rem',
              background: 'rgba(0,200,150,0.05)',
              border: '1px solid rgba(0,200,150,0.25)',
              borderRadius: '0.5rem',
              fontSize: '0.82rem',
              color: 'var(--color-accent)',
            }}>
              {success} — they'll see a notification when they open the app.
            </div>
          )}
        </div>
      )}

      {error && <span style={{ fontSize: '0.8rem', color: 'var(--color-negative)', marginTop: '0.25rem' }}>{error}</span>}

      {/* Pending invites */}
      {pendingInvites.length > 0 && (
        <div style={{ marginTop: '1.25rem' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--color-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>
            Pending Invites ({pendingInvites.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            {pendingInvites.map((inv) => (
              <div key={inv.id} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '0.4rem 0.65rem',
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: '0.4rem',
                gap: '0.5rem',
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  {inv.targetUserId ? (
                    <span style={{ fontSize: '0.82rem', fontWeight: 500, color: 'var(--color-text)' }}>
                      {inv.targetUserId}
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: 'var(--color-muted)' }}>
                      {inv.token.substring(0, 20)}…
                    </span>
                  )}
                </div>
                <button
                  onClick={() => handleRevoke(inv.id)}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    fontSize: '0.75rem', color: 'var(--color-negative)',
                    fontFamily: 'inherit', flexShrink: 0,
                  }}
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
        <Button variant="ghost" onClick={() => { reset(); onClose() }}>Close</Button>
      </div>
    </Modal>
  )
}

// ── Accept Invite Modal ───────────────────────────────────────────────────────
function AcceptInviteModal({
  open, onClose, onAccept,
}: {
  open: boolean
  onClose: () => void
  onAccept: (token: string, name: string) => Promise<unknown>
}) {
  const [raw,   setRaw]   = useState('')
  const [name,  setName]  = useState('')
  const [error, setError] = useState('')
  const [saving,setSaving]= useState(false)

  const parsedToken = raw.includes('join-group/') ? raw.split('join-group/')[1]! : raw.trim()

  const reset = () => { setRaw(''); setName(''); setError('') }

  const handleSubmit = async () => {
    if (!parsedToken) { setError('Enter an invite link or token'); return }
    if (!name.trim()) { setError('Enter your name'); return }
    setSaving(true)
    try {
      await onAccept(parsedToken, name.trim())
      reset(); onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to accept invite')
    } finally { setSaving(false) }
  }

  return (
    <Modal open={open} onClose={() => { reset(); onClose() }} title="Join a Group" width={420}>
      <p style={{ fontSize: '0.82rem', color: 'var(--color-muted)', margin: '0 0 0.5rem' }}>
        Paste an invite link or token you received to join a group.
      </p>
      <Input
        label="Invite Link or Token"
        placeholder="omnifin://join-group/… or paste token"
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
      />
      <Input
        label="Your Name"
        placeholder="How you'll appear in the group"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
      />
      {error && <span style={{ fontSize: '0.8rem', color: 'var(--color-negative)' }}>{error}</span>}
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={() => { reset(); onClose() }}>Cancel</Button>
        <Button variant="primary" onClick={handleSubmit} loading={saving}>Join Group</Button>
      </div>
    </Modal>
  )
}

// ── Pending Invites Banner ────────────────────────────────────────────────────
function PendingInvitesBanner({
  invites,
  onRespond,
}: {
  invites: GroupInviteWithGroup[]
  onRespond: (inviteId: string, accept: boolean) => Promise<unknown>
}) {
  const [responding, setResponding] = useState<string | null>(null)

  if (invites.length === 0) return null

  const handle = async (inviteId: string, accept: boolean) => {
    setResponding(inviteId)
    try { await onRespond(inviteId, accept) }
    finally { setResponding(null) }
  }

  return (
    <div style={{
      padding: '0.85rem 1rem',
      borderRadius: '0.6rem',
      background: 'rgba(0,200,150,0.06)',
      border: '1px solid rgba(0,200,150,0.3)',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.6rem',
    }}>
      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-accent)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        Group Invitations ({invites.length})
      </div>
      {invites.map((inv) => (
        <div key={inv.id} style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          flexWrap: 'wrap',
        }}>
          <span style={{ fontSize: '0.87rem', color: 'var(--color-text)' }}>
            You've been invited to join <strong>{inv.groupName}</strong>
          </span>
          <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
            <Button
              variant="primary"
              size="sm"
              loading={responding === inv.id}
              onClick={() => handle(inv.id, true)}
            >
              Accept
            </Button>
            <Button
              variant="ghost"
              size="sm"
              loading={responding === inv.id}
              onClick={() => handle(inv.id, false)}
            >
              Decline
            </Button>
          </div>
        </div>
      ))}
    </div>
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

// ── Link Transaction Modal ────────────────────────────────────────────────────
function LinkTransactionModal({
  open, onClose, groupId, members, onLink,
}: {
  open: boolean
  onClose: () => void
  groupId: string
  members: { id: string; name: string }[]
  onLink: (groupId: string, transactionId: string, paidById: string, splitAmong: string[]) => Promise<unknown>
}) {
  const [step,        setStep]        = useState<'account' | 'transaction'>('account')
  const [accounts,    setAccounts]    = useState<BankAccount[]>([])
  const [selectedAcc, setSelectedAcc] = useState<BankAccount | null>(null)
  const [loadingAcc,  setLoadingAcc]  = useState(false)
  const [allTx,       setAllTx]       = useState<Transaction[]>([])
  const [loading,     setLoading]     = useState(false)
  const [search,      setSearch]      = useState('')
  const [selectedTx,  setSelectedTx]  = useState<Transaction | null>(null)
  const [paidById,    setPaidById]    = useState('')
  const [splitAmong,  setSplitAmong]  = useState<string[]>([])
  const [error,       setError]       = useState('')
  const [saving,      setSaving]      = useState(false)

  useEffect(() => {
    if (!open) return
    setLoadingAcc(true)
    window.api['bank:list']()
      .then((accs) => { setAccounts(accs); setLoadingAcc(false) })
      .catch((err: unknown) => { console.error(err); setLoadingAcc(false) })
  }, [open])

  async function handleSelectAccount(acc: BankAccount) {
    setSelectedAcc(acc)
    setStep('transaction')
    setLoading(true)
    try {
      const txs = await window.api['bank:transactions'](acc.id)
      setAllTx(txs.filter((t) => t.amount < 0))
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const reset = () => {
    setStep('account'); setSelectedAcc(null); setAllTx([])
    setSearch(''); setSelectedTx(null); setPaidById(''); setSplitAmong([]); setError('')
  }

  const filtered = allTx.filter((t) => {
    const q = search.toLowerCase()
    return t.merchant.toLowerCase().includes(q) || (t.description?.toLowerCase().includes(q) ?? false)
  })

  const toggleSplit = (id: string) =>
    setSplitAmong((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])

  const handleSubmit = async () => {
    if (!selectedTx) { setError('Select a transaction'); return }
    if (!paidById) { setError('Select who paid'); return }
    if (splitAmong.length === 0) { setError('Select at least one person to split with'); return }
    setSaving(true)
    try {
      await onLink(groupId, selectedTx.id, paidById, splitAmong)
      reset(); onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to link transaction')
    } finally { setSaving(false) }
  }

  const memberOptions = members.map((m) => ({ value: m.id, label: m.name }))

  return (
    <Modal open={open} onClose={() => { reset(); onClose() }} title="Link Transaction" width={560}>
      {step === 'account' ? (
        loadingAcc ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}><Spinner size={24} /></div>
        ) : accounts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-muted)', fontSize: '0.875rem' }}>
            No bank accounts connected. Connect an account first.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)' }}>
              Select the account to pull transactions from:
            </p>
            {accounts.map((acc) => (
              <button
                key={acc.id}
                onClick={() => handleSelectAccount(acc)}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '0.75rem 1rem',
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: '0.5rem',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  transition: 'border-color 0.15s',
                  textAlign: 'left',
                  width: '100%',
                }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-accent)' }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border)' }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text)' }}>
                    {acc.label ?? acc.bankName}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.1rem' }}>
                    {acc.iban}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, color: 'var(--color-accent)', fontSize: '0.9rem' }}>
                    {new Intl.NumberFormat('el-GR', { style: 'currency', currency: acc.currency }).format(acc.balance)}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--color-muted)', marginTop: '0.1rem' }}>
                    {acc.bankName}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )
      ) : loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}><Spinner size={24} /></div>
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <button
              onClick={() => setStep('account')}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted)', fontSize: '0.8rem', fontFamily: 'inherit' }}
            >
              ← Change account
            </button>
            {selectedAcc && (
              <span style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>
                · <strong style={{ color: 'var(--color-text)' }}>{selectedAcc.label ?? selectedAcc.bankName}</strong>
              </span>
            )}
          </div>
          <Input
            label="Search transactions"
            placeholder="Filter by merchant or description…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {/* Transaction list */}
          <div style={{
            maxHeight: 220,
            overflowY: 'auto',
            border: '1px solid var(--color-border)',
            borderRadius: '0.5rem',
            marginTop: '0.5rem',
          }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--color-muted)', fontSize: '0.85rem' }}>
                No expense transactions found
              </div>
            ) : (
              filtered.map((tx) => {
                const isSelected = selectedTx?.id === tx.id
                const dateStr = tx.date instanceof Date
                  ? tx.date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })
                  : new Date(tx.date as unknown as string).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })
                return (
                  <button
                    key={tx.id}
                    onClick={() => setSelectedTx(tx)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.55rem 0.75rem',
                      border: 'none',
                      borderBottom: '1px solid var(--color-border)',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      textAlign: 'left',
                      background: isSelected ? 'rgba(0,200,150,0.1)' : 'transparent',
                      transition: 'background 0.12s',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--color-text)' }}>
                        {tx.merchant}
                      </div>
                      {tx.description && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', marginTop: '0.1rem' }}>
                          {tx.description}
                        </div>
                      )}
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: '0.75rem' }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-negative)' }}>
                        {fmt(tx.amount)}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--color-muted)' }}>{dateStr}</div>
                    </div>
                  </button>
                )
              })
            )}
          </div>

          {/* Selected transaction preview */}
          {selectedTx && (
            <div style={{
              marginTop: '0.75rem',
              padding: '0.65rem 0.85rem',
              borderRadius: '0.5rem',
              background: 'rgba(0,200,150,0.06)',
              border: '1px solid rgba(0,200,150,0.25)',
            }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-accent)', marginBottom: '0.3rem' }}>
                🔗 Selected Transaction
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--color-text)' }}>
                  {selectedTx.merchant}
                </span>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--color-text)' }}>
                  {fmt(Math.abs(selectedTx.amount))}
                </span>
              </div>
            </div>
          )}

          {/* Paid by */}
          <Select
            label="Paid by (group member)"
            value={paidById}
            onChange={setPaidById}
            options={memberOptions}
            placeholder="Select person…"
          />

          {/* Split among */}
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
            </div>
            {splitAmong.length > 0 && selectedTx && (
              <div style={{ marginTop: '0.5rem', fontSize: '0.78rem', color: 'var(--color-muted)' }}>
                {fmt(Math.abs(selectedTx.amount) / splitAmong.length)} per person
              </div>
            )}
          </div>

          {error && <span style={{ fontSize: '0.8rem', color: 'var(--color-negative)' }}>{error}</span>}
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => { reset(); onClose() }}>Cancel</Button>
            <Button variant="primary" onClick={handleSubmit} loading={saving}>Link Expense</Button>
          </div>
        </>
      )}
    </Modal>
  )
}

// ── Expense Row ───────────────────────────────────────────────────────────────
function ExpenseRow({ exp }: { exp: GroupExpenseDetail }) {
  return (
    <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
      <td style={{ padding: '0.6rem 0.75rem', fontSize: '0.85rem', color: 'var(--color-text)' }}>
        {exp.transactionId && (
          <span title="Linked from bank transaction" style={{ marginRight: '0.35rem', fontSize: '0.78rem' }}>🔗</span>
        )}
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
  const { groups, members, expenses, balances, pendingInvites, isLoading, selectedGroupId, createGroup, addMember, removeMember, loadGroup, addExpense, linkTransaction, deleteGroup, acceptInvite, respondToInvite } = useGroups()

  const [createGroupOpen,  setCreateGroupOpen]  = useState(false)
  const [addMemberOpen,    setAddMemberOpen]    = useState(false)
  const [addExpenseOpen,   setAddExpenseOpen]   = useState(false)
  const [linkTxOpen,       setLinkTxOpen]       = useState(false)
  const [inviteOpen,       setInviteOpen]       = useState(false)
  const [acceptInviteOpen, setAcceptInviteOpen] = useState(false)
  const [loadingGroup,     setLoadingGroup]     = useState(false)
  const [toastMsg,         setToastMsg]         = useState<string | null>(null)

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
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Button variant="ghost" onClick={() => setAcceptInviteOpen(true)}>Join via Invite</Button>
          <Button variant="primary" onClick={() => setCreateGroupOpen(true)}>+ New Group</Button>
        </div>
      </div>

      <PendingInvitesBanner invites={pendingInvites} onRespond={respondToInvite} />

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
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => { e.stopPropagation(); deleteGroup(g.id) }}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); deleteGroup(g.id) } }}
                      style={{ cursor: 'pointer', color: 'var(--color-muted)', fontSize: '0.7rem', padding: '0 0.1rem', lineHeight: 1 }}
                    >
                      ✕
                    </span>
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
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <Button variant="ghost" size="sm" onClick={() => setLinkTxOpen(true)} disabled={members.length < 2}>
                    🔗 Link Transaction
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => setAddExpenseOpen(true)} disabled={members.length < 2}>
                    + Add Expense
                  </Button>
                </div>
              </div>

              {/* Members */}
              <Card>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text)' }}>
                    Members ({members.length})
                  </span>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <Button variant="ghost" size="sm" onClick={() => setInviteOpen(true)}>Invite</Button>
                    <Button variant="ghost" size="sm" onClick={() => setAddMemberOpen(true)}>+ Add</Button>
                  </div>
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
      {selectedGroupId && (
        <LinkTransactionModal
          open={linkTxOpen}
          onClose={() => setLinkTxOpen(false)}
          groupId={selectedGroupId}
          members={members}
          onLink={linkTransaction}
        />
      )}
      {selectedGroupId && (
        <InviteModal
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
          groupId={selectedGroupId}
        />
      )}
      <AcceptInviteModal
        open={acceptInviteOpen}
        onClose={() => setAcceptInviteOpen(false)}
        onAccept={async (token, name) => {
          const result = await acceptInvite(token, name)
          setToastMsg(`Joined group successfully as "${result.member.name}"`)
          if (result.groupId !== selectedGroupId) {
            await handleSelectGroup(result.groupId)
          }
        }}
      />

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
