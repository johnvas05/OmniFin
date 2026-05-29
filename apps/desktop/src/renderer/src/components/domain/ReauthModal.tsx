import { useState, useEffect } from 'react'
import type { BankConnectionStatus } from '@shared/schema'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import Input from '../ui/Input'

// UC8 alt-flow 2 (Fail 5): a bank session expired during sync; the user
// re-authenticates with the bank and, on success, the flow resumes.
export default function ReauthModal({
  open,
  connection,
  onClose,
  onSuccess,
}: {
  open:       boolean
  connection: BankConnectionStatus | null
  onClose:    () => void
  onSuccess:  () => void
}): React.JSX.Element | null {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error,    setError]    = useState<string | null>(null)
  const [busy,     setBusy]     = useState(false)

  useEffect(() => {
    if (open) { setUsername(''); setPassword(''); setError(null); setBusy(false) }
  }, [open, connection])

  if (!connection) return null

  async function handleSubmit(): Promise<void> {
    if (!connection) return
    if (!username.trim() || !password.trim()) {
      setError('Enter your username and password.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await window.api['bank:reauth'](connection.accountId, username.trim(), password.trim())
      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Re-authentication failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Reconnect ${connection.label ?? connection.bankName}`} width={420}>
      <p style={{ fontSize: '0.82rem', color: 'var(--color-muted)', lineHeight: 1.5, marginBottom: '1rem' }}>
        Your session with <strong style={{ color: 'var(--color-text)' }}>{connection.bankName}</strong> has expired.
        Re-enter your credentials to restore the connection and resume syncing.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <Input
          label="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="e.g. alice_alpha"
          autoFocus
        />
        <Input
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void handleSubmit() }}
          error={error ?? undefined}
        />
      </div>

      {error && (
        <div style={{ fontSize: '0.78rem', color: 'var(--color-negative)', marginTop: '0.6rem' }}>{error}</div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.25rem' }}>
        <Button variant="ghost" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="primary" size="sm" onClick={handleSubmit} disabled={busy}>
          {busy ? 'Reconnecting…' : 'Reconnect'}
        </Button>
      </div>
    </Modal>
  )
}
