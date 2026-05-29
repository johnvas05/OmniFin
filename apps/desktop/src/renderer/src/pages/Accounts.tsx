import { useState } from 'react'
import { useAccounts } from '../hooks/useAccounts'
import { useAccountStore } from '../stores/accountStore'
import AccountCard from '../components/domain/AccountCard'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Input from '../components/ui/Input'
import Modal from '../components/ui/Modal'
import Spinner from '../components/ui/Spinner'
import { useNavigate } from 'react-router-dom'

const KNOWN_BANKS = [
  'Alpha Bank',
  'Eurobank',
  'National Bank of Greece',
  'Piraeus Bank',
  'Attica Bank',
  'Optima Bank',
  'Viva Wallet',
  'Revolut',
  'N26',
]

function formatBalance(amount: number, currency: string): string {
  return new Intl.NumberFormat('el-GR', { style: 'currency', currency }).format(amount)
}

// ── Step indicator ─────────────────────────────────────────────────────────────
function StepDots({ current, total }: { current: number; total: number }) {
  return (
    <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'center', marginBottom: '1.25rem' }}>
      {Array.from({ length: total }, (_, i) => (
        <div
          key={i}
          style={{
            width: i === current ? '1.5rem' : '0.5rem',
            height: '0.5rem',
            borderRadius: '9999px',
            background: i === current ? 'var(--color-accent)' : 'var(--color-border)',
            transition: 'width 0.2s',
          }}
        />
      ))}
    </div>
  )
}

// ── Wizard state ───────────────────────────────────────────────────────────────
interface WizardState {
  bank:     string
  username: string
  password: string
  label:    string
}

const EMPTY_WIZARD: WizardState = {
  bank:     '',
  username: '',
  password: '',
  label:    '',
}

export default function Accounts(): React.JSX.Element {
  const { accounts, isLoading, sync, connect, deleteAccount } = useAccounts()
  const { selectedAccountId, selectAccount } = useAccountStore()

  // Per-currency balance breakdown (mirrors Dashboard logic)
  const balancesByCurrency = accounts.reduce<Record<string, number>>((acc, a) => {
    acc[a.currency] = (acc[a.currency] ?? 0) + a.balance
    return acc
  }, {})
  const eurTotal        = balancesByCurrency['EUR'] ?? 0
  const otherCurrencies = Object.entries(balancesByCurrency).filter(([c]) => c !== 'EUR')
  const navigate = useNavigate()

  // ── Modal visibility ──────────────────────────────────────────────────────
  const [showWizard, setShowWizard]       = useState(false)
  const [showRequestBank, setShowRequestBank] = useState(false)

  // ── Wizard step (0–3) ────────────────────────────────────────────────────
  const [step, setStep]             = useState(0)
  const [form, setForm]             = useState<WizardState>(EMPTY_WIZARD)
  const [connectError, setConnectError] = useState('')
  const [connecting, setConnecting] = useState(false)

  // ── Sync state ───────────────────────────────────────────────────────────
  const [syncingId, setSyncingId] = useState<string | null>(null)

  // ── Request bank form ────────────────────────────────────────────────────
  const [requestBankName, setRequestBankName] = useState('')
  const [requestBankUrl, setRequestBankUrl]   = useState('')
  const [requestSent, setRequestSent]         = useState(false)

  function patch(updates: Partial<WizardState>) {
    setForm((f) => ({ ...f, ...updates }))
  }

  function openWizard() {
    setForm(EMPTY_WIZARD)
    setStep(0)
    setConnectError('')
    setShowWizard(true)
  }

  function closeWizard() {
    setShowWizard(false)
    setStep(0)
    setForm(EMPTY_WIZARD)
    setConnectError('')
  }

  // ── Step navigation ───────────────────────────────────────────────────────
  function goNext() {
    if (step === 1 && (!form.username.trim() || !form.password.trim())) {
      setConnectError('Please enter your username and password.')
      return
    }
    setConnectError('')
    setStep((s) => s + 1)
  }

  function goBack() {
    setConnectError('')
    setStep((s) => Math.max(0, s - 1))
  }

  // ── Final submit ──────────────────────────────────────────────────────────
  async function handleConnect() {
    setConnecting(true)
    setConnectError('')
    try {
      await connect({
        bankName: form.bank,
        username: form.username.trim(),
        password: form.password,
        label:    form.label.trim() || undefined,
      })
      closeWizard()
    } catch (err) {
      setConnectError(
        err instanceof Error ? err.message : 'Connection failed. Please go back and check your credentials.'
      )
    } finally {
      setConnecting(false)
    }
  }

  // ── Sync ──────────────────────────────────────────────────────────────────
  async function handleSync(accountId: string) {
    setSyncingId(accountId)
    try { await sync(accountId) } finally { setSyncingId(null) }
  }

  function handleSelect(accountId: string) {
    selectAccount(accountId)
    navigate('/transactions')
  }

  // ── Wizard steps ──────────────────────────────────────────────────────────
  const STEP_TITLES = ['Select Bank', 'Log In', 'Review', 'Add Label']

  function renderStep() {
    switch (step) {
      // ── Step 0: bank selection ─────────────────────────────────────────
      case 0:
        return (
          <>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginBottom: '1rem' }}>
              Choose your bank from the list below.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {KNOWN_BANKS.map((b) => (
                <button
                  key={b}
                  onClick={() => { patch({ bank: b }); setStep(1) }}
                  style={{
                    padding: '0.75rem 1rem',
                    borderRadius: '0.375rem',
                    border: `1.5px solid ${form.bank === b ? 'var(--color-accent)' : 'var(--color-border)'}`,
                    background: form.bank === b ? 'rgba(0,200,150,0.08)' : 'var(--color-surface)',
                    color: 'var(--color-text)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontSize: '0.875rem',
                    fontFamily: 'inherit',
                    transition: 'border-color 0.15s',
                  }}
                >
                  {b}
                </button>
              ))}
            </div>
            <div style={{ marginTop: '1rem', textAlign: 'center' }}>
              <button
                onClick={() => { setShowWizard(false); setShowRequestBank(true) }}
                style={{ background: 'none', border: 'none', color: 'var(--color-muted)', fontSize: '0.8rem', cursor: 'pointer', textDecoration: 'underline' }}
              >
                My bank is not listed
              </button>
            </div>
          </>
        )

      // ── Step 1: bank credentials ──────────────────────────────────────
      case 1:
        return (
          <>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginBottom: '1rem' }}>
              Enter your <strong style={{ color: 'var(--color-text)' }}>{form.bank}</strong> online banking credentials.
            </p>
            <Input
              label="Username"
              placeholder="Your online banking username"
              value={form.username}
              onChange={(e) => { patch({ username: e.target.value }); setConnectError('') }}
              autoFocus
            />
            <Input
              label="Password"
              type="password"
              placeholder="Your online banking password"
              value={form.password}
              onChange={(e) => { patch({ password: e.target.value }); setConnectError('') }}
              onKeyDown={(e) => e.key === 'Enter' && goNext()}
            />
            {connectError && (
              <div style={{ marginTop: '0.5rem', padding: '0.6rem 0.75rem', background: 'rgba(239,68,68,0.08)', borderRadius: '0.375rem', fontSize: '0.8rem', color: 'var(--color-danger)', borderLeft: '3px solid var(--color-danger)' }}>
                {connectError}
              </div>
            )}
            <div style={{ marginTop: '0.75rem', padding: '0.65rem 0.75rem', background: 'rgba(0,200,150,0.06)', borderRadius: '0.375rem', fontSize: '0.78rem', color: 'var(--color-muted)', borderLeft: '3px solid var(--color-accent)' }}>
              Your credentials are verified securely and never stored on this device.
            </div>
          </>
        )

      // ── Step 2: review ─────────────────────────────────────────────────
      case 2:
        return (
          <>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginBottom: '1rem' }}>
              We'll connect to <strong style={{ color: 'var(--color-text)' }}>{form.bank}</strong> and import your account balance and transaction history.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {[
                ['Bank',     form.bank],
                ['Username', form.username],
              ].map(([label, value]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.6rem 0.75rem', background: 'var(--color-surface)', borderRadius: '0.375rem', border: '1px solid var(--color-border)' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>{label}</span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--color-text)', fontWeight: 500 }}>{value}</span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: '0.75rem', padding: '0.65rem 0.75rem', background: 'rgba(0,200,150,0.06)', borderRadius: '0.375rem', fontSize: '0.78rem', color: 'var(--color-muted)', borderLeft: '3px solid var(--color-accent)' }}>
              Account details and recent transactions will be imported automatically.
            </div>
          </>
        )

      // ── Step 3: label ────────────────────────────────────────────────
      case 3:
        return (
          <>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginBottom: '1rem' }}>
              Give this account an optional nickname so you can find it easily.
            </p>
            <Input
              label="Nickname (optional)"
              placeholder={`e.g. "My Savings", "Work Account"`}
              value={form.label}
              onChange={(e) => patch({ label: e.target.value })}
              autoFocus
            />
            {connectError && (
              <div style={{ marginTop: '0.75rem', padding: '0.6rem 0.75rem', background: 'rgba(239,68,68,0.08)', borderRadius: '0.375rem', fontSize: '0.8rem', color: 'var(--color-danger)', borderLeft: '3px solid var(--color-danger)' }}>
                {connectError}
              </div>
            )}
          </>
        )

      default:
        return null
    }
  }

  function renderWizardFooter() {
    if (step === 0) return null
    return (
      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'space-between', marginTop: '1.25rem' }}>
        <Button variant="secondary" onClick={goBack}>← Back</Button>
        {step < 3 ? (
          <Button variant="primary" onClick={goNext}>Next →</Button>
        ) : (
          <Button variant="primary" loading={connecting} onClick={handleConnect}>
            Connect Account
          </Button>
        )}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* ── Page header ─────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontWeight: 700, fontSize: '1.4rem', color: 'var(--color-text)' }}>
            Bank Accounts
          </h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
            Manage your connected bank accounts and view balances
          </p>
        </div>
        <Button variant="primary" onClick={openWizard}>+ Connect Account</Button>
      </div>

      {/* ── Total balance summary ────────────────────────────────────── */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-muted)', marginBottom: '0.25rem' }}>Total Balance</div>
            {isLoading ? (
              <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--color-accent)', letterSpacing: '-1px', lineHeight: 1.1 }}>—</div>
            ) : (
              <>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--color-accent)', letterSpacing: '-1px', lineHeight: 1.1 }}>
                  {formatBalance(eurTotal, 'EUR')}
                </div>
                {otherCurrencies.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.35rem' }}>
                    {otherCurrencies.map(([currency, amount]) => (
                      <span key={currency} style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-text)', opacity: 0.75 }}>
                        {formatBalance(amount, currency)}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
          <div style={{ height: '3rem', width: '1px', background: 'var(--color-border)' }} />
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-muted)', marginBottom: '0.25rem' }}>Accounts</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text)' }}>{accounts.length}</div>
          </div>
          <div style={{ marginLeft: 'auto', fontSize: '0.8rem', color: 'var(--color-muted)' }}>
            Click an account to view its transactions →
          </div>
        </div>
      </Card>

      {/* ── Account cards ────────────────────────────────────────────── */}
      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <Spinner size={32} />
        </div>
      ) : accounts.length === 0 ? (
        <Card>
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-muted)' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>🏦</div>
            <div style={{ fontWeight: 600, marginBottom: '0.4rem', color: 'var(--color-text)' }}>No accounts connected</div>
            <div style={{ fontSize: '0.85rem', marginBottom: '1rem' }}>Connect your first bank account to get started</div>
            <Button variant="primary" onClick={openWizard}>Connect Account</Button>
          </div>
        </Card>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
          {accounts.map((account) => (
            <AccountCard
              key={account.id}
              account={account}
              onSync={handleSync}
              onSelect={handleSelect}
              onDelete={deleteAccount}
              isSelected={selectedAccountId === account.id}
              isSyncing={syncingId === account.id}
            />
          ))}
        </div>
      )}

      {/* ── Connect Wizard Modal ─────────────────────────────────────── */}
      <Modal
        open={showWizard}
        onClose={closeWizard}
        title={STEP_TITLES[step] ?? 'Connect Account'}
        width={440}
      >
        <StepDots current={step} total={4} />
        {renderStep()}
        {renderWizardFooter()}
      </Modal>

      {/* ── Request New Bank Modal ───────────────────────────────────── */}
      <Modal
        open={showRequestBank}
        onClose={() => { setShowRequestBank(false); setRequestBankName(''); setRequestBankUrl(''); setRequestSent(false) }}
        title="Request Bank Support"
        width={420}
      >
        {requestSent ? (
          <div style={{ textAlign: 'center', padding: '1.5rem 0' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>✅</div>
            <div style={{ fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.4rem' }}>Request submitted</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--color-muted)', marginBottom: '1.25rem' }}>
              Our team will review your request and prioritize adding <strong>{requestBankName}</strong>.
            </div>
            <Button variant="primary" onClick={() => { setShowRequestBank(false); setRequestSent(false) }}>Close</Button>
          </div>
        ) : (
          <>
            <p style={{ fontSize: '0.875rem', color: 'var(--color-muted)', marginBottom: '1rem', lineHeight: 1.6 }}>
              Let us know which bank you need and we'll prioritize it based on demand.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <Input
                label="Bank name"
                placeholder="e.g. Pancreta Bank"
                value={requestBankName}
                onChange={(e) => setRequestBankName(e.target.value)}
              />
              <Input
                label="Bank website (optional)"
                placeholder="https://www.example.com"
                value={requestBankUrl}
                onChange={(e) => setRequestBankUrl(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
              <Button variant="secondary" onClick={() => setShowRequestBank(false)}>Cancel</Button>
              <Button
                variant="primary"
                onClick={() => { if (requestBankName.trim()) setRequestSent(true) }}
              >
                Submit Request
              </Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}
