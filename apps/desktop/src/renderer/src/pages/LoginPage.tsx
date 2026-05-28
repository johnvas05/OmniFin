import { useState } from 'react'
import { useAuthStore } from '../stores/authStore'

export default function LoginPage(): React.JSX.Element {
  const login = useAuthStore((s) => s.login)
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [error,    setError]    = useState<string | null>(null)
  const [loading,  setLoading]  = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const err = await login(email.trim(), password)
    setLoading(false)
    if (err) setError(err)
  }

  return (
    <div style={{
      minHeight:      '100vh',
      display:        'flex',
      alignItems:     'center',
      justifyContent: 'center',
      background:     'var(--color-bg)',
    }}>
      <div style={{
        width:        '100%',
        maxWidth:     '400px',
        padding:      '2.5rem',
        background:   'var(--color-surface)',
        borderRadius: '12px',
        border:       '1px solid var(--color-border)',
        boxShadow:    '0 8px 32px rgba(0,0,0,0.24)',
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            fontSize:   '2rem',
            fontWeight: 800,
            color:      'var(--color-accent)',
            letterSpacing: '-0.02em',
          }}>
            OmniFin
          </div>
          <div style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', marginTop: '0.25rem' }}>
            Sign in to your account
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
            <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)' }}>
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoFocus
              style={{
                padding:      '0.625rem 0.875rem',
                background:   'var(--color-bg)',
                border:       '1px solid var(--color-border)',
                borderRadius: '8px',
                color:        'var(--color-text)',
                fontSize:     '0.9375rem',
                outline:      'none',
                width:        '100%',
                boxSizing:    'border-box',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
            <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)' }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              style={{
                padding:      '0.625rem 0.875rem',
                background:   'var(--color-bg)',
                border:       '1px solid var(--color-border)',
                borderRadius: '8px',
                color:        'var(--color-text)',
                fontSize:     '0.9375rem',
                outline:      'none',
                width:        '100%',
                boxSizing:    'border-box',
              }}
            />
          </div>

          {error && (
            <div style={{
              padding:      '0.625rem 0.875rem',
              background:   'rgba(239,68,68,0.1)',
              border:       '1px solid rgba(239,68,68,0.3)',
              borderRadius: '8px',
              color:        '#ef4444',
              fontSize:     '0.875rem',
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop:    '0.5rem',
              padding:      '0.75rem',
              background:   loading ? 'var(--color-border)' : 'var(--color-accent)',
              border:       'none',
              borderRadius: '8px',
              color:        '#fff',
              fontSize:     '0.9375rem',
              fontWeight:   600,
              cursor:       loading ? 'not-allowed' : 'pointer',
              transition:   'opacity 0.15s',
            }}
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        {/* Test account hints */}
        <div style={{
          marginTop:    '1.5rem',
          padding:      '0.875rem',
          background:   'rgba(0,200,150,0.06)',
          border:       '1px solid rgba(0,200,150,0.2)',
          borderRadius: '8px',
          fontSize:     '0.8125rem',
          color:        'var(--color-text-muted)',
        }}>
          <div style={{ fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem' }}>
            Test accounts
          </div>
          <div>alice@test.com / alice123</div>
          <div>bob@test.com / bob123</div>
        </div>
      </div>
    </div>
  )
}
