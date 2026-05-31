import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import type { SupportFormInput, SupportTicket } from '../../../shared/schema'

type Category = SupportFormInput['category']
type Status   = SupportTicket['status']

const CATEGORIES: { value: Category; label: string; icon: string; desc: string }[] = [
  { value: 'general',          label: 'General Question',   icon: '💬', desc: 'Anything you need help with' },
  { value: 'bug',              label: 'Bug Report',         icon: '🐛', desc: 'Something is not working correctly' },
  { value: 'platform_request', label: 'Platform Request',   icon: '🔗', desc: 'Request a new bank or broker' },
  { value: 'billing',          label: 'Billing',            icon: '💳', desc: 'Subscription or payment questions' },
  { value: 'other',            label: 'Other',              icon: '📋', desc: 'Something else entirely' },
]

const STATUS_COLOR: Record<Status, string> = {
  open:        'var(--color-accent)',
  in_progress: '#f59e0b',
  resolved:    '#22c55e',
  closed:      'var(--color-muted)',
}

const STATUS_LABEL: Record<Status, string> = {
  open:        'Open',
  in_progress: 'In Progress',
  resolved:    'Resolved',
  closed:      'Closed',
}

const inputStyle: React.CSSProperties = {
  width:        '100%',
  padding:      '0.5rem 0.75rem',
  background:   'var(--color-surface)',
  border:       '1px solid var(--color-border)',
  borderRadius: 6,
  color:        'var(--color-text)',
  fontSize:     '0.875rem',
  boxSizing:    'border-box',
  fontFamily:   'inherit',
}

const labelStyle: React.CSSProperties = {
  display:      'block',
  fontSize:     '0.8125rem',
  fontWeight:   500,
  color:        'var(--color-muted)',
  marginBottom: '0.375rem',
}

const COOKIE_CONSENT_KEY = 'omnifin.cookies.consented'

type SubmitStep = 'category' | 'ai_offer' | 'form'

// ── Cookie Consent Modal ───────────────────────────────────────────────────

function CookieConsentModal({ onAccept, onDecline }: { onAccept: () => void; onDecline: () => void }) {
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999,
    }}>
      <div style={{
        background: 'var(--color-surface)', border: '1px solid var(--color-border)',
        borderRadius: 10, padding: '2rem', maxWidth: 440, width: '100%', margin: '0 1rem',
        display: 'flex', flexDirection: 'column', gap: '1rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span style={{ fontSize: '1.5rem' }}>🍪</span>
          <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-text)', margin: 0 }}>
            Cookie Consent Required
          </h2>
        </div>
        <p style={{ fontSize: '0.875rem', color: 'var(--color-muted)', lineHeight: 1.6, margin: 0 }}>
          Submitting a support ticket sends your message and device information to our servers.
          We use this data only to respond to your request. By clicking <strong>Accept &amp; Submit</strong>,
          you consent to this data being processed.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
          <button
            onClick={onDecline}
            style={{
              padding: '0.5rem 1rem', background: 'var(--color-bg)',
              color: 'var(--color-muted)', border: '1px solid var(--color-border)',
              borderRadius: 6, cursor: 'pointer', fontSize: '0.875rem', fontFamily: 'inherit',
            }}
          >
            Decline
          </button>
          <button
            onClick={onAccept}
            style={{
              padding: '0.5rem 1.25rem', background: 'var(--color-accent)',
              color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer',
              fontWeight: 600, fontSize: '0.875rem', fontFamily: 'inherit',
            }}
          >
            Accept &amp; Submit
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Support(): React.JSX.Element {
  const navigate = useNavigate()

  const [tab, setTab]               = useState<'submit' | 'tickets'>('submit')
  const [step, setStep]             = useState<SubmitStep>('category')
  const [category, setCategory]     = useState<Category>('general')
  const [subject, setSubject]       = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted]   = useState(false)
  const [tickets, setTickets]       = useState<SupportTicket[]>([])
  const [loading, setLoading]       = useState(false)
  const [showCookieConsent, setShowCookieConsent] = useState(false)
  const [cookiesDeclined, setCookiesDeclined]     = useState(false)

  useEffect(() => {
    if (tab === 'tickets') loadTickets()
  }, [tab])

  function resetSubmitFlow() {
    setStep('category')
    setCategory('general')
    setSubject('')
    setDescription('')
    setSubmitted(false)
    setCookiesDeclined(false)
  }

  async function loadTickets(): Promise<void> {
    setLoading(true)
    try {
      setTickets(await window.api['support:list']())
    } finally {
      setLoading(false)
    }
  }

  async function doSubmit(): Promise<void> {
    setSubmitting(true)
    try {
      await window.api['support:submit']({ category, subject, description })
      setSubmitted(true)
      setSubject('')
      setDescription('')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (submitting) return
    if (localStorage.getItem(COOKIE_CONSENT_KEY) === 'true') {
      await doSubmit()
    } else {
      setShowCookieConsent(true)
    }
  }

  async function handleCookieAccept(): Promise<void> {
    localStorage.setItem(COOKIE_CONSENT_KEY, 'true')
    setShowCookieConsent(false)
    await doSubmit()
  }

  function handleCookieDecline(): void {
    setShowCookieConsent(false)
    setCookiesDeclined(true)
  }

  const canSubmit = !submitting && subject.trim().length > 0 && description.length >= 10
  const selectedCategory = CATEGORIES.find((c) => c.value === category)!

  return (
    <div style={{ padding: '2rem', maxWidth: 720, margin: '0 auto' }}>
      {showCookieConsent && (
        <CookieConsentModal onAccept={handleCookieAccept} onDecline={handleCookieDecline} />
      )}
      <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem', color: 'var(--color-text)' }}>
        Help Center
      </h1>
      <p style={{ color: 'var(--color-muted)', marginBottom: '1.75rem', fontSize: '0.875rem' }}>
        Submit a support ticket or view your previous requests.
      </p>

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--color-border)', marginBottom: '1.5rem' }}>
        {(['submit', 'tickets'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding:       '0.5rem 1rem',
              background:    'none',
              border:        'none',
              borderBottom:  tab === t ? '2px solid var(--color-accent)' : '2px solid transparent',
              color:         tab === t ? 'var(--color-accent)' : 'var(--color-muted)',
              fontWeight:    tab === t ? 600 : 400,
              cursor:        'pointer',
              fontSize:      '0.875rem',
              marginBottom:  '-1px',
            }}
          >
            {t === 'submit' ? 'Submit a Ticket' : 'My Tickets'}
          </button>
        ))}
      </div>

      {/* ── Submit flow ── */}
      {tab === 'submit' && (
        submitted ? (
          <div style={{
            background:   'var(--color-surface)',
            border:       '1px solid var(--color-border)',
            borderRadius: 8,
            padding:      '2.5rem',
            textAlign:    'center',
          }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>✓</div>
            <p style={{ fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.5rem' }}>
              Ticket submitted
            </p>
            <p style={{ color: 'var(--color-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
              Your request has been saved. View it anytime in the My Tickets tab.
            </p>
            <button
              onClick={resetSubmitFlow}
              style={{
                padding:      '0.5rem 1.25rem',
                background:   'var(--color-accent)',
                color:        '#fff',
                border:       'none',
                borderRadius: 6,
                cursor:       'pointer',
                fontWeight:   600,
                fontSize:     '0.875rem',
              }}
            >
              Submit another ticket
            </button>
          </div>

        ) : step === 'category' ? (

          /* Step 1 — Category selection */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ fontSize: '0.9rem', color: 'var(--color-text)', fontWeight: 600 }}>
              What do you need help with?
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.75rem' }}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  onClick={() => { setCategory(cat.value); setStep('ai_offer') }}
                  style={{
                    background:   category === cat.value ? 'rgba(0,200,150,0.1)' : 'var(--color-surface)',
                    border:       `1px solid ${category === cat.value ? 'var(--color-accent)' : 'var(--color-border)'}`,
                    borderRadius: 8,
                    padding:      '1rem',
                    cursor:       'pointer',
                    textAlign:    'left',
                    display:      'flex',
                    flexDirection:'column',
                    gap:          '0.4rem',
                    fontFamily:   'inherit',
                    transition:   'border-color 0.15s',
                  }}
                >
                  <span style={{ fontSize: '1.4rem' }}>{cat.icon}</span>
                  <span style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--color-text)' }}>{cat.label}</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-muted)', lineHeight: 1.4 }}>{cat.desc}</span>
                </button>
              ))}
            </div>
          </div>

        ) : step === 'ai_offer' ? (

          /* Step 2 — AI assistant offer */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <button
              onClick={() => setStep('category')}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted)', fontSize: '0.8rem', fontFamily: 'inherit', textAlign: 'left', width: 'fit-content' }}
            >
              ← Back
            </button>
            <div
              style={{
                background:   'var(--color-surface)',
                border:       '1px solid var(--color-border)',
                borderRadius: 10,
                padding:      '2rem',
                textAlign:    'center',
                display:      'flex',
                flexDirection:'column',
                alignItems:   'center',
                gap:          '1rem',
              }}
            >
              <span style={{ fontSize: '2.5rem' }}>🤖</span>
              <div>
                <p style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--color-text)', marginBottom: '0.5rem' }}>
                  Try our AI assistant first
                </p>
                <p style={{ fontSize: '0.875rem', color: 'var(--color-muted)', lineHeight: 1.6, maxWidth: '380px' }}>
                  For <strong style={{ color: 'var(--color-text)' }}>{selectedCategory.label}</strong> issues,
                  our AI assistant may be able to help you right away — no waiting required.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center', width: '100%' }}>
                <button
                  onClick={() => navigate('/agent')}
                  style={{
                    flex:         '1 1 180px',
                    padding:      '0.625rem 1.25rem',
                    background:   'var(--color-accent)',
                    color:        '#fff',
                    border:       'none',
                    borderRadius: 6,
                    cursor:       'pointer',
                    fontWeight:   600,
                    fontSize:     '0.875rem',
                    fontFamily:   'inherit',
                  }}
                >
                  🤖 Try AI Assistant
                </button>
                <button
                  onClick={() => setStep('form')}
                  style={{
                    flex:         '1 1 180px',
                    padding:      '0.625rem 1.25rem',
                    background:   'var(--color-bg)',
                    color:        'var(--color-text)',
                    border:       '1px solid var(--color-border)',
                    borderRadius: 6,
                    cursor:       'pointer',
                    fontWeight:   500,
                    fontSize:     '0.875rem',
                    fontFamily:   'inherit',
                  }}
                >
                  Contact Support directly →
                </button>
              </div>
            </div>
          </div>

        ) : (

          /* Step 3 — Contact form */
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.25rem' }}>
              <button
                type="button"
                onClick={() => setStep('ai_offer')}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted)', fontSize: '0.8rem', fontFamily: 'inherit' }}
              >
                ← Back
              </button>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>
                Category: <strong style={{ color: 'var(--color-text)' }}>{selectedCategory.icon} {selectedCategory.label}</strong>
              </span>
            </div>

            <div>
              <label style={labelStyle}>Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of your issue"
                maxLength={200}
                required
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your issue in detail (minimum 10 characters)"
                rows={6}
                minLength={10}
                maxLength={2000}
                required
                style={{ ...inputStyle, resize: 'vertical' }}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--color-muted)' }}>
                {description.length} / 2000
              </span>
            </div>

            {cookiesDeclined && (
              <div style={{
                padding: '0.75rem 1rem', borderRadius: 6,
                background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)',
                fontSize: '0.825rem', color: 'var(--color-text)', lineHeight: 1.5,
              }}>
                <strong>Submission blocked.</strong> Cookie consent is required to send a support ticket.
                {' '}<button
                  type="button"
                  onClick={() => { setCookiesDeclined(false); setShowCookieConsent(true) }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-accent)', fontSize: '0.825rem', fontFamily: 'inherit', textDecoration: 'underline', padding: 0 }}
                >
                  Review consent
                </button>
              </div>
            )}
            <div>
              <button
                type="submit"
                disabled={!canSubmit || cookiesDeclined}
                style={{
                  padding:      '0.625rem 1.5rem',
                  background:   'var(--color-accent)',
                  color:        '#fff',
                  border:       'none',
                  borderRadius: 6,
                  cursor:       (canSubmit && !cookiesDeclined) ? 'pointer' : 'not-allowed',
                  fontWeight:   600,
                  fontSize:     '0.875rem',
                  opacity:      (canSubmit && !cookiesDeclined) ? 1 : 0.5,
                }}
              >
                {submitting ? 'Submitting…' : 'Submit Ticket'}
              </button>
            </div>
          </form>
        )
      )}

      {/* ── My Tickets ── */}
      {tab === 'tickets' && (
        loading ? (
          <p style={{ color: 'var(--color-muted)', fontSize: '0.875rem' }}>Loading…</p>
        ) : tickets.length === 0 ? (
          <div style={{
            background:   'var(--color-surface)',
            border:       '1px solid var(--color-border)',
            borderRadius: 8,
            padding:      '2rem',
            textAlign:    'center',
          }}>
            <p style={{ color: 'var(--color-muted)', fontSize: '0.875rem' }}>
              No tickets submitted yet.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {tickets.map((ticket) => (
              <div
                key={ticket.id}
                style={{
                  background:   'var(--color-surface)',
                  border:       '1px solid var(--color-border)',
                  borderRadius: 8,
                  padding:      '1rem 1.25rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{
                    fontSize:      '0.6875rem',
                    fontWeight:    600,
                    padding:       '0.125rem 0.5rem',
                    borderRadius:  999,
                    background:    STATUS_COLOR[ticket.status] + '22',
                    color:         STATUS_COLOR[ticket.status],
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                  }}>
                    {STATUS_LABEL[ticket.status]}
                  </span>
                  <span style={{
                    fontSize:     '0.6875rem',
                    color:        'var(--color-muted)',
                    padding:      '0.125rem 0.5rem',
                    background:   'var(--color-border)',
                    borderRadius: 999,
                  }}>
                    {CATEGORIES.find((c) => c.value === ticket.category)?.label ?? ticket.category}
                  </span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginLeft: 'auto' }}>
                    {new Date(ticket.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p style={{ fontWeight: 600, color: 'var(--color-text)', fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                  {ticket.subject}
                </p>
                <p style={{ color: 'var(--color-muted)', fontSize: '0.8125rem', lineHeight: 1.5 }}>
                  {ticket.description.length > 120
                    ? ticket.description.slice(0, 120) + '…'
                    : ticket.description}
                </p>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  )
}
