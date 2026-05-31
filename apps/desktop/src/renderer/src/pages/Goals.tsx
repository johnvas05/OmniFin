import { useState, useEffect, useCallback, useRef } from 'react'
import * as Tabs from '@radix-ui/react-tabs'
import { useGoals } from '../hooks/useGoals'
import Card from '../components/ui/Card'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Modal from '../components/ui/Modal'
import Select from '../components/ui/Select'
import Spinner from '../components/ui/Spinner'
import type { CreateGoalInput, SavingsGoal } from '@shared/schema'

const fmt = (n: number) => new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR' }).format(n)

const PERIOD_OPTIONS = [
  { value: 'daily',   label: 'Daily'   },
  { value: 'weekly',  label: 'Weekly'  },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly',  label: 'Yearly'  },
]

// ── Expense Goal Card ─────────────────────────────────────────────────────────
function ExpenseGoalCard({
  id, name, limitAmount, period,
  spent, notificationThreshold, onDelete,
}: {
  id: string; name: string; limitAmount: number; period: string
  spent: number; notificationThreshold: number; onDelete: (id: string) => void
}) {
  const pct  = Math.round(Math.min((spent / limitAmount) * 100, 100))
  const over = spent >= limitAmount
  const near = !over && pct >= notificationThreshold

  return (
    <Card style={{ padding: 0 }}>
      <div style={{ padding: '1rem 1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text)' }}>{name}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', marginTop: '0.1rem' }}>
              {period.charAt(0).toUpperCase() + period.slice(1)} budget
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {over
              ? <Badge variant="negative">Over budget</Badge>
              : near
              ? <Badge variant="warning">Approaching limit</Badge>
              : <Badge variant="positive">On track</Badge>
            }
            <Button variant="ghost" size="sm" onClick={() => onDelete(id)} style={{ padding: '0.15rem 0.4rem', fontSize: '0.7rem', color: 'var(--color-muted)' }}>
              ✕
            </Button>
          </div>
        </div>

        <div style={{ height: 8, borderRadius: 9999, background: 'var(--color-border)', overflow: 'hidden', marginBottom: '0.5rem' }}>
          <div style={{
            height: '100%', width: `${pct}%`, borderRadius: 9999, transition: 'width 0.4s',
            background: over ? 'var(--color-negative)' : near ? 'var(--color-warning)' : 'var(--color-accent)',
          }} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
          <span style={{ color: 'var(--color-muted)' }}>Spent: <strong style={{ color: over ? 'var(--color-negative)' : 'var(--color-text)' }}>{fmt(spent)}</strong></span>
          <span style={{ color: 'var(--color-muted)' }}>Limit: <strong style={{ color: 'var(--color-text)' }}>{fmt(limitAmount)}</strong></span>
          <span style={{ fontWeight: 700, color: over ? 'var(--color-negative)' : near ? 'var(--color-warning)' : 'var(--color-accent)' }}>{pct}%</span>
        </div>

        {over && (
          <div style={{ marginTop: '0.6rem', padding: '0.5rem 0.75rem', background: 'rgba(239,68,68,0.1)', borderRadius: '0.375rem', border: '1px solid rgba(239,68,68,0.3)', fontSize: '0.78rem', color: 'var(--color-negative)' }}>
            ⚠ You have exceeded this budget by {fmt(spent - limitAmount)}.
          </div>
        )}
        {near && !over && (
          <div style={{ marginTop: '0.6rem', padding: '0.5rem 0.75rem', background: 'rgba(245,158,11,0.1)', borderRadius: '0.375rem', border: '1px solid rgba(245,158,11,0.3)', fontSize: '0.78rem', color: 'var(--color-warning)' }}>
            ⚡ You have used {pct}% of your budget (notification at {notificationThreshold}%) — only {fmt(limitAmount - spent)} remaining.
          </div>
        )}
      </div>
    </Card>
  )
}

// ── Deposit Modal ─────────────────────────────────────────────────────────────
function DepositModal({ open, goalName, onClose, onDeposit }: {
  open: boolean; goalName: string
  onClose: () => void
  onDeposit: (amount: number) => Promise<void>
}) {
  const [amount,  setAmount]  = useState('')
  const [error,   setError]   = useState('')
  const [saving,  setSaving]  = useState(false)

  const reset = () => { setAmount(''); setError('') }

  const handleSubmit = async () => {
    const n = parseFloat(amount)
    if (!amount || isNaN(n) || n <= 0) { setError('Enter a positive amount'); return }
    setSaving(true)
    try {
      await onDeposit(n)
      reset()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save deposit')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={() => { reset(); onClose() }} title={`Add Savings — ${goalName}`} width={360}>
      <Input
        label="Amount (€)"
        type="number"
        placeholder="e.g. 200"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      {error && <p style={{ color: 'var(--color-danger)', fontSize: '0.82rem' }}>{error}</p>}
      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <Button variant="ghost" onClick={() => { reset(); onClose() }}>Cancel</Button>
        <Button variant="primary" onClick={handleSubmit} disabled={saving}>
          {saving ? 'Saving…' : 'Add Savings'}
        </Button>
      </div>
    </Modal>
  )
}

// ── Savings Goal Card ─────────────────────────────────────────────────────────
function SavingsGoalCard({
  id, name, targetAmount, currentAmount, dueDate, onDelete, onDeposit,
}: {
  id: string; name: string; targetAmount: number; currentAmount: number
  dueDate?: Date | null
  onDelete:  (id: string) => void
  onDeposit: (id: string) => void
}) {
  const pct  = Math.round(Math.min((currentAmount / targetAmount) * 100, 100))
  const done = currentAmount >= targetAmount

  const monthsLeft = dueDate
    ? Math.max(0, (dueDate.getFullYear() - new Date().getFullYear()) * 12 + dueDate.getMonth() - new Date().getMonth())
    : null

  const monthly = monthsLeft && monthsLeft > 0
    ? Math.ceil((targetAmount - currentAmount) / monthsLeft)
    : null

  return (
    <Card style={{ padding: 0 }}>
      <div style={{ padding: '1rem 1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text)' }}>{name}</div>
            {dueDate && (
              <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', marginTop: '0.1rem' }}>
                Due {dueDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {done
              ? <Badge variant="positive">✓ Complete</Badge>
              : <Badge variant="neutral">{pct}%</Badge>
            }
            <Button variant="ghost" size="sm" onClick={() => onDelete(id)} style={{ padding: '0.15rem 0.4rem', fontSize: '0.7rem', color: 'var(--color-muted)' }}>
              ✕
            </Button>
          </div>
        </div>

        <div style={{ height: 8, borderRadius: 9999, background: 'var(--color-border)', overflow: 'hidden', marginBottom: '0.5rem' }}>
          <div style={{
            height: '100%', width: `${pct}%`, borderRadius: 9999, transition: 'width 0.4s',
            background: done ? 'var(--color-positive)' : 'var(--color-accent)',
          }} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
          <span style={{ color: 'var(--color-muted)' }}>Saved: <strong style={{ color: 'var(--color-text)' }}>{fmt(currentAmount)}</strong></span>
          <span style={{ color: 'var(--color-muted)' }}>Target: <strong style={{ color: 'var(--color-text)' }}>{fmt(targetAmount)}</strong></span>
        </div>

        {monthly !== null && !done && (
          <div style={{ marginTop: '0.6rem', padding: '0.5rem 0.75rem', background: 'rgba(0,200,150,0.08)', borderRadius: '0.375rem', border: '1px solid rgba(0,200,150,0.2)', fontSize: '0.78rem', color: 'var(--color-accent)' }}>
            Save {fmt(monthly)}/month to reach your goal in {monthsLeft} month{monthsLeft !== 1 ? 's' : ''}.
          </div>
        )}

        {!done && (
          <Button
            variant="primary" size="sm"
            style={{ marginTop: '0.75rem', width: '100%' }}
            onClick={() => onDeposit(id)}
          >
            + Add Savings
          </Button>
        )}
      </div>
    </Card>
  )
}

// ── Create Goal Modal ─────────────────────────────────────────────────────────
function CreateGoalModal({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (d: CreateGoalInput) => Promise<void> }) {
  const [type,                  setType]                  = useState<'expense' | 'savings'>('expense')
  const [name,                  setName]                  = useState('')
  const [limitAmount,           setLimitAmount]           = useState('')
  const [targetAmount,          setTargetAmount]          = useState('')
  const [period,                setPeriod]                = useState('monthly')
  const [dueDate,               setDueDate]               = useState('')
  const [notificationThreshold, setNotificationThreshold] = useState(80)
  const [error,                 setError]                 = useState('')
  const [saving,                setSaving]                = useState(false)

  const reset = () => {
    setName(''); setLimitAmount(''); setTargetAmount(''); setPeriod('monthly')
    setDueDate(''); setNotificationThreshold(80); setError('')
  }

  const handleSubmit = async () => {
    if (!name.trim()) { setError('Name is required'); return }

    const input: CreateGoalInput = type === 'expense'
      ? {
          type: 'expense',
          name: name.trim(),
          limitAmount: parseFloat(limitAmount),
          period: period as 'daily' | 'weekly' | 'monthly' | 'yearly',
          notificationThreshold,
        }
      : {
          type: 'savings',
          name: name.trim(),
          targetAmount: parseFloat(targetAmount),
          dueDate: dueDate ? new Date(dueDate) : undefined,
        }

    const parsed = type === 'expense'
      ? !isNaN(parseFloat(limitAmount)) && parseFloat(limitAmount) > 0
      : !isNaN(parseFloat(targetAmount)) && parseFloat(targetAmount) > 0

    if (!parsed) { setError('Please enter a valid amount'); return }

    setSaving(true)
    try {
      await onCreate(input)
      reset()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create goal')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={() => { reset(); onClose() }} title="Create Goal" width={440}>
      {/* Type selector */}
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        {(['expense', 'savings'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setType(t)}
            style={{
              flex: 1, padding: '0.6rem', borderRadius: '0.375rem', cursor: 'pointer',
              border: `2px solid ${type === t ? 'var(--color-accent)' : 'var(--color-border)'}`,
              background: type === t ? 'rgba(0,200,150,0.08)' : 'var(--color-bg)',
              color: type === t ? 'var(--color-accent)' : 'var(--color-muted)',
              fontWeight: 600, fontSize: '0.85rem', fontFamily: 'inherit',
            }}
          >
            {t === 'expense' ? '💸 Expense Budget' : '🎯 Savings Goal'}
          </button>
        ))}
      </div>

      <Input label="Goal Name" placeholder={type === 'expense' ? 'e.g. Monthly Groceries' : 'e.g. Emergency Fund'} value={name} onChange={(e) => setName(e.target.value)} />

      {type === 'expense' ? (
        <>
          <Input label="Monthly Limit (€)" type="number" placeholder="e.g. 400" value={limitAmount} onChange={(e) => setLimitAmount(e.target.value)} />
          <Select label="Period" value={period} onChange={setPeriod} options={PERIOD_OPTIONS} />
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-muted)', marginBottom: '0.375rem' }}>
              <span>Notify me when spending reaches</span>
              <span style={{ color: 'var(--color-accent)', fontWeight: 700 }}>{notificationThreshold}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={95}
              step={5}
              value={notificationThreshold}
              onChange={(e) => setNotificationThreshold(parseInt(e.target.value, 10))}
              style={{ width: '100%', accentColor: 'var(--color-accent)' }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
              <span>50%</span><span>95%</span>
            </div>
          </div>
        </>
      ) : (
        <>
          <Input label="Target Amount (€)" type="number" placeholder="e.g. 5000" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} />
          <Input label="Due Date (optional)" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </>
      )}

      {error && <span style={{ fontSize: '0.8rem', color: 'var(--color-negative)' }}>{error}</span>}

      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={() => { reset(); onClose() }}>Cancel</Button>
        <Button variant="primary" onClick={handleSubmit} loading={saving}>Create Goal</Button>
      </div>
    </Modal>
  )
}

// ── Obligation Card ───────────────────────────────────────────────────────────
function ObligationCard({
  ob, onReserve, onDelete, onEdit, onMarkPaid,
}: {
  ob: SavingsGoal
  onReserve:  (planId: string) => void
  onDelete:   (planId: string) => void
  onEdit:     (ob: SavingsGoal) => void
  onMarkPaid: (planId: string) => void
}) {
  const pct  = Math.round(Math.min(ob.progress, 100))
  const done = ob.reservedAmount >= ob.amount

  const dueDate = ob.dueDate instanceof Date ? ob.dueDate : new Date(ob.dueDate as unknown as string)
  const isPast  = dueDate < new Date()

  return (
    <Card style={{ padding: 0 }}>
      <div style={{ padding: '1rem 1.25rem' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text)' }}>
              🔒 {ob.name}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--color-muted)', marginTop: '0.1rem' }}>
              Due {dueDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
              {isPast && !done && <span style={{ color: 'var(--color-negative)', marginLeft: '0.4rem' }}>· Overdue</span>}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {ob.recurring && <Badge variant="neutral">🔄 Recurring</Badge>}
            {done
              ? <Badge variant="positive">✓ Funded</Badge>
              : isPast
              ? <Badge variant="negative">Overdue</Badge>
              : <Badge variant="neutral">{pct}%</Badge>
            }
            <Button
              variant="ghost" size="sm"
              onClick={() => onDelete(ob.id)}
              style={{ padding: '0.15rem 0.4rem', fontSize: '0.7rem', color: 'var(--color-muted)' }}
            >✕</Button>
          </div>
        </div>

        {/* Progress bar */}
        <div style={{ height: 8, borderRadius: 9999, background: 'var(--color-border)', overflow: 'hidden', marginBottom: '0.5rem' }}>
          <div style={{
            height: '100%', width: `${pct}%`, borderRadius: 9999, transition: 'width 0.4s',
            background: done ? 'var(--color-positive)' : isPast ? 'var(--color-negative)' : 'var(--color-accent)',
          }} />
        </div>

        {/* Amounts row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '0.6rem' }}>
          <span style={{ color: 'var(--color-muted)' }}>
            Reserved: <strong style={{ color: 'var(--color-text)' }}>{fmt(ob.reservedAmount)}</strong>
            <span style={{ color: 'var(--color-muted)' }}> / {fmt(ob.amount)}</span>
          </span>
          <span style={{ color: 'var(--color-muted)' }}>
            Monthly: <strong style={{ color: 'var(--color-accent)' }}>{fmt(ob.monthlyAmount)}</strong>
          </span>
        </div>

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Button
            variant="ghost" size="sm"
            onClick={() => onEdit(ob)}
            style={{ fontSize: '0.78rem' }}
          >
            Edit
          </Button>
          {!done && (
            <Button
              variant="secondary" size="sm"
              onClick={() => onReserve(ob.id)}
              style={{ flex: 1, fontSize: '0.78rem' }}
            >
              + Reserve Amount
            </Button>
          )}
          {(done || isPast) && (
            <Button
              variant="primary" size="sm"
              onClick={() => onMarkPaid(ob.id)}
              style={{ flex: 1, fontSize: '0.78rem' }}
            >
              {ob.recurring ? '✓ Paid & Restart' : '✓ Mark as Paid'}
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}

// ── Reserve Amount Modal ──────────────────────────────────────────────────────
function ReserveModal({
  open, planId, onClose, onConfirm,
}: {
  open:      boolean
  planId:    string
  onClose:   () => void
  onConfirm: (planId: string, amount: number) => Promise<void>
}) {
  const [amount,  setAmount]  = useState('')
  const [error,   setError]   = useState('')
  const [loading, setLoading] = useState(false)

  const reset = () => { setAmount(''); setError('') }

  const handleConfirm = async () => {
    const n = parseFloat(amount)
    if (isNaN(n) || n <= 0) { setError('Enter a positive amount'); return }
    setLoading(true)
    try {
      await onConfirm(planId, n)
      reset(); onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to reserve')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onClose={() => { reset(); onClose() }} title="Reserve Amount" width={380}>
      <Input
        label="Amount (€)" type="number" placeholder="e.g. 500"
        value={amount} onChange={(e) => setAmount(e.target.value)}
      />
      {error && <span style={{ fontSize: '0.8rem', color: 'var(--color-negative)' }}>{error}</span>}
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={() => { reset(); onClose() }}>Cancel</Button>
        <Button variant="primary" onClick={handleConfirm} loading={loading}>Reserve</Button>
      </div>
    </Modal>
  )
}

// ── Create Obligation Modal (two-step: form → confirmation) ───────────────────
function CreateObligationModal({
  open, onClose, onCreate,
}: {
  open:    boolean
  onClose: () => void
  onCreate: (name: string, amount: number, startDate: Date, dueDate: Date, recurring: boolean) => Promise<void>
}) {
  const [step,          setStep]          = useState<'form' | 'confirm'>('form')
  const [name,          setName]          = useState('')
  const [amount,        setAmount]        = useState('')
  const [startDate,     setStartDate]     = useState('')
  const [dueDate,       setDueDate]       = useState('')
  const [recurring,     setRecurring]     = useState(false)
  const [error,         setError]         = useState('')
  const [loading,       setLoading]       = useState(false)
  const [monthlyPreview, setMonthlyPreview] = useState(0)

  const reset = () => {
    setStep('form')
    setName(''); setAmount(''); setStartDate(''); setDueDate('')
    setRecurring(false); setError(''); setMonthlyPreview(0)
  }

  const handleContinue = () => {
    if (!name.trim()) { setError('Enter a name for this obligation'); return }
    const n = parseFloat(amount)
    if (isNaN(n) || n <= 0) { setError('Enter a valid amount'); return }
    if (!startDate) { setError('Select a start date'); return }
    if (!dueDate)   { setError('Select a due date'); return }
    const start = new Date(startDate)
    const due   = new Date(dueDate)
    if (due <= start) { setError('Due date must be after start date'); return }
    const months = Math.max(1, (due.getFullYear() - start.getFullYear()) * 12 + (due.getMonth() - start.getMonth()))
    setMonthlyPreview(Math.round((n / months) * 100) / 100)
    setError('')
    setStep('confirm')
  }

  const handleSubmit = async () => {
    setLoading(true)
    try {
      await onCreate(name.trim(), parseFloat(amount), new Date(startDate), new Date(dueDate), recurring)
      reset(); onClose()
    } catch (e) {
      setStep('form')
      setError(e instanceof Error ? e.message : 'Failed to create obligation')
    } finally {
      setLoading(false)
    }
  }

  const rowStyle: React.CSSProperties = {
    display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0',
    borderBottom: '1px solid var(--color-border)', fontSize: '0.85rem',
  }

  return (
    <Modal open={open} onClose={() => { reset(); onClose() }} title="New Financial Obligation" width={440}>
      {step === 'form' ? (
        <>
          <Input label="Obligation Name" placeholder="e.g. Car purchase, Emergency fund…" value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Target Amount (€)" type="number" placeholder="e.g. 10000" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Input label="Start Date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <Input label="Due Date"   type="date" value={dueDate}   onChange={(e) => setDueDate(e.target.value)} />
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--color-text)', cursor: 'pointer' }}>
            <input
              type="checkbox" checked={recurring}
              onChange={(e) => setRecurring(e.target.checked)}
              style={{ accentColor: 'var(--color-accent)', width: 16, height: 16 }}
            />
            Recurring obligation (resets after due date)
          </label>
          {error && <span style={{ fontSize: '0.8rem', color: 'var(--color-negative)' }}>{error}</span>}
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => { reset(); onClose() }}>Cancel</Button>
            <Button variant="primary" onClick={handleContinue}>Continue →</Button>
          </div>
        </>
      ) : (
        <>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginBottom: '0.75rem' }}>
            Review before creating your obligation:
          </p>
          <div style={{ background: 'var(--color-bg)', borderRadius: '0.5rem', border: '1px solid var(--color-border)', padding: '0.5rem 0.75rem', marginBottom: '0.75rem' }}>
            <div style={rowStyle}>
              <span style={{ color: 'var(--color-muted)' }}>Name</span>
              <strong style={{ color: 'var(--color-text)' }}>{name}</strong>
            </div>
            <div style={rowStyle}>
              <span style={{ color: 'var(--color-muted)' }}>Total Amount</span>
              <strong style={{ color: 'var(--color-text)' }}>{fmt(parseFloat(amount))}</strong>
            </div>
            <div style={{ ...rowStyle, borderBottom: 'none' }}>
              <span style={{ color: 'var(--color-muted)' }}>Monthly Amount</span>
              <strong style={{ color: 'var(--color-accent)', fontSize: '1rem' }}>{fmt(monthlyPreview)}</strong>
            </div>
            <div style={rowStyle}>
              <span style={{ color: 'var(--color-muted)' }}>Start Date</span>
              <span style={{ color: 'var(--color-text)' }}>{startDate}</span>
            </div>
            <div style={{ ...rowStyle, borderBottom: 'none' }}>
              <span style={{ color: 'var(--color-muted)' }}>Due Date</span>
              <span style={{ color: 'var(--color-text)' }}>{dueDate}</span>
            </div>
            {recurring && (
              <div style={{ marginTop: '0.4rem', fontSize: '0.75rem', color: 'var(--color-accent)' }}>🔄 Recurring — resets automatically after due date</div>
            )}
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setStep('form')}>← Back</Button>
            <Button variant="primary" onClick={handleSubmit} loading={loading}>Create Obligation</Button>
          </div>
        </>
      )}
    </Modal>
  )
}

// ── Edit Obligation Modal ─────────────────────────────────────────────────────
function EditObligationModal({
  open, obligation, onClose, onSave,
}: {
  open:       boolean
  obligation: SavingsGoal | null
  onClose:    () => void
  onSave:     (planId: string, name: string, amount: number, startDate: Date, dueDate: Date, recurring: boolean) => Promise<void>
}) {
  const [name,      setName]      = useState('')
  const [amount,    setAmount]    = useState('')
  const [startDate, setStartDate] = useState('')
  const [dueDate,   setDueDate]   = useState('')
  const [recurring, setRecurring] = useState(false)
  const [error,     setError]     = useState('')
  const [loading,   setLoading]   = useState(false)

  useEffect(() => {
    if (!obligation) return
    setName(obligation.name)
    setAmount(String(obligation.amount))
    const start = obligation.startDate instanceof Date ? obligation.startDate : new Date(obligation.startDate as unknown as string)
    const due   = obligation.dueDate   instanceof Date ? obligation.dueDate   : new Date(obligation.dueDate   as unknown as string)
    setStartDate(start.toISOString().split('T')[0] ?? '')
    setDueDate(due.toISOString().split('T')[0] ?? '')
    setRecurring(obligation.recurring)
    setError('')
  }, [obligation])

  const handleSave = async () => {
    if (!obligation) return
    if (!name.trim()) { setError('Enter a name'); return }
    const n = parseFloat(amount)
    if (isNaN(n) || n <= 0) { setError('Enter a valid amount'); return }
    if (!startDate || !dueDate) { setError('Select both dates'); return }
    const start = new Date(startDate)
    const due   = new Date(dueDate)
    if (due <= start) { setError('Due date must be after start date'); return }
    setLoading(true)
    try {
      await onSave(obligation.id, name.trim(), n, start, due, recurring)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update obligation')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Edit Obligation" width={440}>
      <Input label="Obligation Name" value={name} onChange={(e) => setName(e.target.value)} />
      <Input label="Target Amount (€)" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <Input label="Start Date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
      <Input label="Due Date"   type="date" value={dueDate}   onChange={(e) => setDueDate(e.target.value)} />
      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--color-text)', cursor: 'pointer' }}>
        <input
          type="checkbox" checked={recurring}
          onChange={(e) => setRecurring(e.target.checked)}
          style={{ accentColor: 'var(--color-accent)', width: 16, height: 16 }}
        />
        Recurring obligation
      </label>
      {error && <span style={{ fontSize: '0.8rem', color: 'var(--color-negative)' }}>{error}</span>}
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={handleSave} loading={loading}>Save Changes</Button>
      </div>
    </Modal>
  )
}

// ── Mark Paid / Reschedule Modal (UC11 Alt Flow 2) ────────────────────────────
function MarkPaidModal({
  open, obligation, onClose, onConfirm,
}: {
  open:       boolean
  obligation: SavingsGoal | null
  onClose:    () => void
  onConfirm:  (planId: string, rescheduleToDate?: Date) => Promise<void>
}) {
  const [rescheduleDate, setRescheduleDate] = useState('')
  const [loading,        setLoading]        = useState(false)
  const [error,          setError]          = useState('')

  useEffect(() => {
    if (!obligation) return
    if (obligation.recurring) {
      const oldStart = obligation.startDate instanceof Date ? obligation.startDate : new Date(obligation.startDate as unknown as string)
      const oldDue   = obligation.dueDate   instanceof Date ? obligation.dueDate   : new Date(obligation.dueDate   as unknown as string)
      const months   = Math.max(1, (oldDue.getFullYear() - oldStart.getFullYear()) * 12 + (oldDue.getMonth() - oldStart.getMonth()))
      const suggested = new Date()
      suggested.setMonth(suggested.getMonth() + months)
      setRescheduleDate(suggested.toISOString().split('T')[0] ?? '')
    }
    setError('')
  }, [obligation])

  const handleConfirm = async () => {
    if (!obligation) return
    if (obligation.recurring && !rescheduleDate) { setError('Select a new due date for the next cycle'); return }
    setLoading(true)
    try {
      await onConfirm(
        obligation.id,
        obligation.recurring && rescheduleDate ? new Date(rescheduleDate) : undefined,
      )
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to mark as paid')
    } finally {
      setLoading(false)
    }
  }

  if (!obligation) return null

  const dueDate     = obligation.dueDate instanceof Date ? obligation.dueDate : new Date(obligation.dueDate as unknown as string)
  const daysOverdue = Math.floor((Date.now() - dueDate.getTime()) / (24 * 60 * 60 * 1000))
  const shortfall   = obligation.amount - obligation.reservedAmount

  return (
    <Modal open={open} onClose={onClose} title="Missed Payment" width={420}>
      <div style={{ padding: '0.5rem 0.75rem', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: '0.5rem', marginBottom: '0.75rem' }}>
        <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-negative)' }}>
          ⚠ {obligation.name} is {daysOverdue} day{daysOverdue !== 1 ? 's' : ''} overdue
        </div>
        <div style={{ fontSize: '0.78rem', color: 'var(--color-muted)', marginTop: '0.25rem' }}>
          Shortfall: <strong style={{ color: 'var(--color-negative)' }}>{fmt(shortfall)}</strong> unreserved of {fmt(obligation.amount)} total
        </div>
      </div>

      {obligation.recurring ? (
        <>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted)', marginBottom: '0.5rem' }}>
            Set the new due date for the next cycle. The monthly saving amount will be recalculated automatically.
          </p>
          <Input label="Next Due Date" type="date" value={rescheduleDate} onChange={(e) => setRescheduleDate(e.target.value)} />
        </>
      ) : (
        <p style={{ fontSize: '0.82rem', color: 'var(--color-muted)' }}>
          Confirm marking this obligation as paid. It will be removed without full reservation.
        </p>
      )}

      {error && <span style={{ fontSize: '0.8rem', color: 'var(--color-negative)' }}>{error}</span>}
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={handleConfirm} loading={loading}>
          {obligation.recurring ? '✓ Paid & Reschedule' : '✓ Confirm Payment'}
        </Button>
      </div>
    </Modal>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
type ActiveTab = 'expense' | 'savings' | 'obligations'

export default function Goals(): React.JSX.Element {
  const { goals, spending, isLoading, create, deleteGoal, reloadGoals } = useGoals()
  const [modalOpen,       setModalOpen]       = useState(false)
  const [obligationModal, setObligationModal] = useState(false)
  const [reservePlanId,   setReservePlanId]   = useState<string | null>(null)
  const [depositGoalId,   setDepositGoalId]   = useState<string | null>(null)
  const [activeTab,       setActiveTab]       = useState<ActiveTab>('expense')
  const [editingObligation,  setEditingObligation]  = useState<SavingsGoal | null>(null)
  const [markPaidObligation, setMarkPaidObligation] = useState<SavingsGoal | null>(null)

  // ── Startup checks (once per session) ────────────────────────────────────
  const startupChecked = useRef(false)
  useEffect(() => {
    if (startupChecked.current) return
    startupChecked.current = true
    window.api['goal:sweepExpired']().catch(console.error)
    window.api['obligation:checkAlerts']().catch(console.error)
  }, [])

  // ── Obligations state ─────────────────────────────────────────────────────
  const [obligations,        setObligations]        = useState<SavingsGoal[]>([])
  const [obligationsLoading, setObligationsLoading] = useState(false)

  const loadObligations = useCallback(() => {
    setObligationsLoading(true)
    window.api['obligation:listAll']()
      .then((list) => setObligations(list))
      .catch(console.error)
      .finally(() => setObligationsLoading(false))
  }, [])

  useEffect(() => { loadObligations() }, [loadObligations])

  const handleCreateObligation = async (
    name: string, amount: number, startDate: Date, dueDate: Date, recurring: boolean,
  ) => {
    await window.api['obligation:create']({ name, amount, startDate, dueDate, recurring })
    loadObligations()
  }

  const handleReserve = async (planId: string, amount: number) => {
    await window.api['obligation:reserve'](planId, amount)
    loadObligations()
  }

  const handleDeleteObligation = async (planId: string) => {
    await window.api['obligation:delete'](planId)
    setObligations((prev) => prev.filter((o) => o.id !== planId))
  }

  const handleEditObligation = async (
    planId: string, name: string, amount: number, startDate: Date, dueDate: Date, recurring: boolean,
  ) => {
    await window.api['obligation:update'](planId, name, amount, startDate, dueDate, recurring)
    setEditingObligation(null)
    loadObligations()
  }

  const handleMarkPaid = async (planId: string, rescheduleToDate?: Date) => {
    await window.api['obligation:markPaid'](planId, rescheduleToDate)
    loadObligations()
  }

  const handleMarkPaidClick = (planId: string) => {
    const ob = obligations.find((o) => o.id === planId)
    if (!ob) return
    const dueDate = ob.dueDate instanceof Date ? ob.dueDate : new Date(ob.dueDate as unknown as string)
    const isPast  = dueDate < new Date()
    const done    = ob.reservedAmount >= ob.amount
    if (isPast && !done) {
      setMarkPaidObligation(ob)
    } else {
      void handleMarkPaid(planId)
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  const handleDeposit = async (goalId: string, amount: number) => {
    await window.api['goal:addSavings'](goalId, amount)
    await reloadGoals()
    setDepositGoalId(null)
  }

  const expenseGoals = goals.filter((g) => g.type === 'expense')
  const savingsGoals = goals.filter((g) => g.type === 'savings')
  const depositingGoal = savingsGoals.find((g) => g.id === depositGoalId)

  if (isLoading) {
    return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Spinner size={28} /></div>
  }

  const tabStyle = (val: ActiveTab): React.CSSProperties => ({
    padding: '0.5rem 1.25rem', fontSize: '0.875rem', fontWeight: activeTab === val ? 600 : 500,
    background: 'transparent', border: 'none',
    borderBottom: `2px solid ${activeTab === val ? 'var(--color-accent)' : 'transparent'}`,
    cursor: 'pointer', fontFamily: 'inherit',
    color: activeTab === val ? 'var(--color-accent)' : 'var(--color-muted)',
    transition: 'color 0.15s, border-color 0.15s',
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-text)' }}>Goals &amp; Budgets</h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
            {goals.length} goal{goals.length !== 1 ? 's' : ''} · {expenseGoals.length} budgets · {savingsGoals.length} savings · {obligations.length} obligations
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {activeTab === 'obligations'
            ? <Button variant="primary" onClick={() => setObligationModal(true)}>+ New Obligation</Button>
            : <Button variant="primary" onClick={() => setModalOpen(true)}>+ New Goal</Button>
          }
        </div>
      </div>

      <Tabs.Root value={activeTab} onValueChange={(v) => setActiveTab(v as ActiveTab)}>
        <Tabs.List style={{ display: 'flex', borderBottom: '1px solid var(--color-border)', marginBottom: '1.25rem' }}>
          <Tabs.Trigger value="expense" style={tabStyle('expense')}>
            💸 Expense Budgets ({expenseGoals.length})
          </Tabs.Trigger>
          <Tabs.Trigger value="savings" style={tabStyle('savings')}>
            🎯 Savings Goals ({savingsGoals.length})
          </Tabs.Trigger>
          <Tabs.Trigger value="obligations" style={tabStyle('obligations')}>
            🔒 Obligations ({obligations.length})
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="expense">
          {expenseGoals.length === 0
            ? (
              <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--color-muted)' }}>
                <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>💸</div>
                <p style={{ fontSize: '0.9rem' }}>No expense budgets yet</p>
                <p style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>Set monthly spending limits to track your expenses</p>
                <Button variant="primary" size="sm" style={{ marginTop: '1rem' }} onClick={() => setModalOpen(true)}>Create Budget</Button>
              </div>
            )
            : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1rem' }}>
                {expenseGoals.map((g) => g.type === 'expense' && (
                  <ExpenseGoalCard
                    key={g.id}
                    id={g.id}
                    name={g.name}
                    limitAmount={g.limitAmount}
                    period={g.period}
                    spent={spending[g.id] ?? 0}
                    notificationThreshold={g.notificationThreshold ?? 80}
                    onDelete={deleteGoal}
                  />
                ))}
              </div>
            )
          }
        </Tabs.Content>

        <Tabs.Content value="savings">
          {savingsGoals.length === 0
            ? (
              <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--color-muted)' }}>
                <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>🎯</div>
                <p style={{ fontSize: '0.9rem' }}>No savings goals yet</p>
                <p style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>Create a goal and track your progress toward it</p>
                <Button variant="primary" size="sm" style={{ marginTop: '1rem' }} onClick={() => setModalOpen(true)}>Create Goal</Button>
              </div>
            )
            : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1rem' }}>
                {savingsGoals.map((g) => g.type === 'savings' && (
                  <SavingsGoalCard
                    key={g.id}
                    id={g.id}
                    name={g.name}
                    targetAmount={g.targetAmount}
                    currentAmount={g.currentAmount}
                    dueDate={g.dueDate ?? null}
                    onDelete={deleteGoal}
                    onDeposit={setDepositGoalId}
                  />
                ))}
              </div>
            )
          }
        </Tabs.Content>

        <Tabs.Content value="obligations">
          {obligationsLoading
            ? <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}><Spinner size={24} /></div>
            : obligations.length === 0
            ? (
              <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--color-muted)' }}>
                <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>🔒</div>
                <p style={{ fontSize: '0.9rem' }}>No financial obligations yet</p>
                <p style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  Link a savings plan to a goal and track monthly reservations
                </p>
                <Button variant="primary" size="sm" style={{ marginTop: '1rem' }} onClick={() => setObligationModal(true)}>
                  Create Obligation
                </Button>
              </div>
            )
            : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1rem' }}>
                {obligations.map((ob) => (
                  <ObligationCard
                    key={ob.id}
                    ob={ob}
                    onReserve={(id) => setReservePlanId(id)}
                    onDelete={handleDeleteObligation}
                    onEdit={(o) => setEditingObligation(o)}
                    onMarkPaid={handleMarkPaidClick}
                  />
                ))}
              </div>
            )
          }
        </Tabs.Content>
      </Tabs.Root>

      <CreateGoalModal open={modalOpen} onClose={() => setModalOpen(false)} onCreate={create} />

      {depositingGoal && depositingGoal.type === 'savings' && (
        <DepositModal
          open={!!depositGoalId}
          goalName={depositingGoal.name}
          onClose={() => setDepositGoalId(null)}
          onDeposit={(amount) => handleDeposit(depositingGoal.id, amount)}
        />
      )}

      <CreateObligationModal
        open={obligationModal}
        onClose={() => setObligationModal(false)}
        onCreate={handleCreateObligation}
      />

      {reservePlanId && (
        <ReserveModal
          open={!!reservePlanId}
          planId={reservePlanId}
          onClose={() => setReservePlanId(null)}
          onConfirm={handleReserve}
        />
      )}

      <EditObligationModal
        open={!!editingObligation}
        obligation={editingObligation}
        onClose={() => setEditingObligation(null)}
        onSave={handleEditObligation}
      />

      <MarkPaidModal
        open={!!markPaidObligation}
        obligation={markPaidObligation}
        onClose={() => setMarkPaidObligation(null)}
        onConfirm={handleMarkPaid}
      />
    </div>
  )
}
