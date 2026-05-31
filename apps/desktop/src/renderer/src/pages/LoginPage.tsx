import { useState } from 'react'
import { useAuthStore } from '../stores/authStore'

type Mode = 'login' | 'register'

export default function LoginPage(): React.JSX.Element {
  const login    = useAuthStore((s) => s.login)
  const register = useAuthStore((s) => s.register)

  const [mode, setMode]           = useState<Mode>('login')
  const [name, setName]           = useState('')
  const [email, setEmail]         = useState('')
  const [password, setPassword]   = useState('')
  const [confirm, setConfirm]     = useState('')
  const [error, setError]         = useState<string | null>(null)
  const [loading, setLoading]     = useState(false)

  function switchMode(next: Mode) {
    setMode(next)
    setError(null)
    setName('')
    setEmail('')
    setPassword('')
    setConfirm('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (mode === 'register') {
      if (name.trim().length === 0) { setError('Name is required'); return }
      if (password.length < 8)      { setError('Password must be at least 8 characters'); return }
      if (password !== confirm)      { setError('Passwords do not match'); return }
    }

    setLoading(true)
    const err = mode === 'login'
      ? await login(email.trim(), password)
      : await register(name.trim(), email.trim(), password)
    setLoading(false)
    if (err) setError(err)
  }

  const inputStyle: React.CSSProperties = {
    padding:      '0.625rem 0.875rem',
    background:   'var(--color-bg)',
    border:       '1px solid var(--color-border)',
    borderRadius: '8px',
    color:        'var(--color-text)',
    fontSize:     '0.9375rem',
    outline:      'none',
    width:        '100%',
    boxSizing:    'border-box',
    fontFamily:   'inherit',
  }

  const labelStyle: React.CSSProperties = {
    fontSize:   '0.8125rem',
    fontWeight: 600,
    color:      'var(--color-text)',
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
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-accent)', letterSpacing: '-0.02em' }}>
            OmniFin
          </div>
          <div style={{ color: 'var(--color-muted)', fontSize: '0.875rem', marginTop: '0.25rem' }}>
            {mode === 'login' ? 'Sign in to your account' : 'Create a new account'}
          </div>
        </div>

        {/* Mode tabs */}
        <div style={{
          display:      'flex',
          marginBottom: '1.5rem',
          background:   'var(--color-bg)',
          borderRadius: '8px',
          padding:      '3px',
          gap:          '3px',
        }}>
          {(['login', 'register'] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => switchMode(m)}
              style={{
                flex:         1,
                padding:      '0.5rem',
                border:       'none',
                borderRadius: '6px',
                fontSize:     '0.875rem',
                fontWeight:   600,
                cursor:       'pointer',
                transition:   'background 0.15s, color 0.15s',
                background:   mode === m ? 'var(--color-surface)' : 'transparent',
                color:        mode === m ? 'var(--color-accent)'  : 'var(--color-muted)',
                fontFamily:   'inherit',
              }}
            >
              {m === 'login' ? 'Sign in' : 'Create account'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

          {/* Name — register only */}
          {mode === 'register' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
              <label style={labelStyle}>Full name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
                required
                autoFocus
                style={inputStyle}
              />
            </div>
          )}

          {/* Email */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
            <label style={labelStyle}>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoFocus={mode === 'login'}
              style={inputStyle}
            />
          </div>

          {/* Password */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
            <label style={labelStyle}>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Min. 8 characters' : '••••••••'}
              required
              style={inputStyle}
            />
          </div>

          {/* Confirm password — register only */}
          {mode === 'register' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
              <label style={labelStyle}>Confirm password</label>
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="••••••••"
                required
                style={inputStyle}
              />
            </div>
          )}

          {/* Error */}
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

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop:    '0.25rem',
              padding:      '0.75rem',
              background:   loading ? 'var(--color-border)' : 'var(--color-accent)',
              border:       'none',
              borderRadius: '8px',
              color:        '#fff',
              fontSize:     '0.9375rem',
              fontWeight:   600,
              cursor:       loading ? 'not-allowed' : 'pointer',
              transition:   'opacity 0.15s',
              fontFamily:   'inherit',
            }}
          >
            {loading
              ? (mode === 'login' ? 'Signing in…' : 'Creating account…')
              : (mode === 'login' ? 'Sign in'     : 'Create account')}
          </button>
        </form>

        {/* Test account hints — login only */}
        {mode === 'login' && (
          <div style={{
            marginTop:    '1.5rem',
            padding:      '0.875rem',
            background:   'rgba(0,200,150,0.06)',
            border:       '1px solid rgba(0,200,150,0.2)',
            borderRadius: '8px',
            fontSize:     '0.8125rem',
            color:        'var(--color-muted)',
          }}>
            <div style={{ fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem' }}>
              Test accounts
            </div>
            <div>alice@test.com / alice123</div>
            <div>bob@test.com / bob123</div>
          </div>
        )}
      </div>
    </div>
  )
}
