import { useLocation } from 'react-router-dom'
import { useAuthStore } from '../../stores/authStore'

const TITLES: Record<string, string> = {
  '/dashboard':    'Dashboard',
  '/accounts':     'Bank Accounts',
  '/transactions': 'Transactions',
  '/groups':       'Expense Groups',
  '/portfolio':    'Portfolio',
  '/assets':       'Non-Liquid Assets',
  '/goals':        'Goals & Obligations',
  '/news':         'Market News',
  '/agent':        'AI Agent',
  '/support':      'Help Center',
}

export default function Header(): React.JSX.Element {
  const { pathname } = useLocation()
  const title  = TITLES[pathname] ?? 'OmniFin'
  const user   = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)

  return (
    <header
      style={{
        height:        '56px',
        display:       'flex',
        alignItems:    'center',
        justifyContent:'space-between',
        padding:       '0 1.5rem',
        borderBottom:  '1px solid var(--color-border)',
        background:    'var(--color-surface)',
        flexShrink:    0,
      }}
    >
      <h1 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-text)' }}>{title}</h1>

      {user && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
          <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
            {user.name}
          </span>
          <button
            onClick={() => logout()}
            style={{
              padding:      '0.375rem 0.75rem',
              background:   'transparent',
              border:       '1px solid var(--color-border)',
              borderRadius: '6px',
              color:        'var(--color-text-muted)',
              fontSize:     '0.8125rem',
              cursor:       'pointer',
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </header>
  )
}
