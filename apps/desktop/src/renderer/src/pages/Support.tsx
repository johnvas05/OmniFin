import React, { useState, useEffect } from 'react'
import type { SupportFormInput, SupportTicket } from '../../../shared/schema'

type Category = SupportFormInput['category']
type Status   = SupportTicket['status']

const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'general',          label: 'General Question' },
  { value: 'bug',              label: 'Bug Report' },
  { value: 'platform_request', label: 'Platform Request' },
  { value: 'billing',          label: 'Billing' },
  { value: 'other',            label: 'Other' },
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

export default function Support(): React.JSX.Element {
  const [tab, setTab]               = useState<'submit' | 'tickets'>('submit')
  const [category, setCategory]     = useState<Category>('general')
  const [subject, setSubject]       = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted]   = useState(false)
  const [tickets, setTickets]       = useState<SupportTicket[]>([])
  const [loading, setLoading]       = useState(false)

  useEffect(() => {
    if (tab === 'tickets') loadTickets()
  }, [tab])

  async function loadTickets(): Promise<void> {
    setLoading(true)
    try {
      setTickets(await window.api['support:list']())
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    try {
      await window.api['support:submit']({ category, subject, description })
      setSubmitted(true)
      setSubject('')
      setDescription('')
      setCategory('general')
    } finally {
      setSubmitting(false)
    }
  }

  const canSubmit = !submitting && subject.trim().length > 0 && description.length >= 10

  return (
    <div style={{ padding: '2rem', maxWidth: 720, margin: '0 auto' }}>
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

      {/* Submit form */}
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
              onClick={() => setSubmitted(false)}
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
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div>
              <label style={labelStyle}>Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                style={inputStyle}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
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

            <div>
              <button
                type="submit"
                disabled={!canSubmit}
                style={{
                  padding:      '0.625rem 1.5rem',
                  background:   'var(--color-accent)',
                  color:        '#fff',
                  border:       'none',
                  borderRadius: 6,
                  cursor:       canSubmit ? 'pointer' : 'not-allowed',
                  fontWeight:   600,
                  fontSize:     '0.875rem',
                  opacity:      canSubmit ? 1 : 0.5,
                }}
              >
                {submitting ? 'Submitting…' : 'Submit Ticket'}
              </button>
            </div>
          </form>
        )
      )}

      {/* My Tickets */}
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
