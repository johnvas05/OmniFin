import { useState } from 'react'
import type { Category, Transaction } from '@shared/schema'
import Modal from '../ui/Modal'
import Select from '../ui/Select'
import Input from '../ui/Input'
import Button from '../ui/Button'

interface CategoryPickerProps {
  open: boolean
  transaction: Transaction | null
  categories: Category[]
  onAssign: (transactionId: string, categoryId: string, bulk: boolean) => Promise<void>
  onCreateCategory: (name: string, icon: string) => Promise<Category>
  onClose: () => void
}

type View = 'pick' | 'create'

export default function CategoryPicker({
  open,
  transaction,
  categories,
  onAssign,
  onCreateCategory,
  onClose,
}: CategoryPickerProps) {
  const [view, setView]               = useState<View>('pick')
  const [selectedId, setSelectedId]   = useState('')
  const [bulk, setBulk]               = useState(false)
  const [saving, setSaving]           = useState(false)

  const [newName, setNewName]         = useState('')
  const [newIcon, setNewIcon]         = useState('')
  const [creating, setCreating]       = useState(false)
  const [nameError, setNameError]     = useState('')

  function handleClose() {
    setView('pick'); setSelectedId(''); setBulk(false)
    setNewName(''); setNewIcon(''); setNameError('')
    onClose()
  }

  async function handleAssign() {
    if (!transaction || !selectedId) return
    setSaving(true)
    try {
      await onAssign(transaction.id, selectedId, bulk)
      handleClose()
    } finally {
      setSaving(false)
    }
  }

  async function handleCreate() {
    if (!newName.trim()) { setNameError('Name is required'); return }
    setCreating(true)
    try {
      const cat = await onCreateCategory(newName.trim(), newIcon.trim())
      setSelectedId(cat.id)
      setView('pick')
      setNewName(''); setNewIcon(''); setNameError('')
    } finally {
      setCreating(false)
    }
  }

  const options = categories.map((c) => ({
    value: c.id,
    label: `${c.icon ? c.icon + ' ' : ''}${c.name}`,
  }))

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={view === 'pick' ? 'Assign Category' : 'New Category'}
      width={420}
    >
      {view === 'pick' ? (
        <>
          {transaction && (
            <div style={{ fontSize: '0.85rem', color: 'var(--color-muted)' }}>
              Transaction:{' '}
              <span style={{ color: 'var(--color-text)', fontWeight: 500 }}>
                {transaction.merchant}
              </span>
            </div>
          )}

          <Select
            label="Category"
            value={selectedId}
            onChange={setSelectedId}
            options={options}
            placeholder="Pick a category…"
          />

          {/* Bulk-reassign toggle */}
          {transaction && (
            <label
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.85rem', color: 'var(--color-muted)' }}
            >
              <input
                type="checkbox"
                checked={bulk}
                onChange={(e) => setBulk(e.target.checked)}
                style={{ accentColor: 'var(--color-accent)', width: 14, height: 14 }}
              />
              Apply to all <strong style={{ color: 'var(--color-text)' }}>{transaction.merchant}</strong> transactions
            </label>
          )}

          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'space-between' }}>
            <Button variant="ghost" size="sm" onClick={() => setView('create')}>
              + New category
            </Button>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Button variant="secondary" size="sm" onClick={handleClose}>Cancel</Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!selectedId}
                loading={saving}
                onClick={handleAssign}
              >
                Apply
              </Button>
            </div>
          </div>
        </>
      ) : (
        <>
          <Input
            label="Category name"
            placeholder="e.g. Entertainment"
            value={newName}
            onChange={(e) => { setNewName(e.target.value); setNameError('') }}
            error={nameError}
            autoFocus
          />
          <Input
            label="Icon (emoji, optional)"
            placeholder="e.g. 🎬"
            value={newIcon}
            onChange={(e) => setNewIcon(e.target.value)}
            style={{ maxWidth: '120px' }}
          />
          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
            <Button variant="secondary" size="sm" onClick={() => setView('pick')}>Back</Button>
            <Button variant="primary" size="sm" loading={creating} onClick={handleCreate}>
              Create
            </Button>
          </div>
        </>
      )}
    </Modal>
  )
}
