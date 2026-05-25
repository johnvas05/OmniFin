import { useLocation } from 'react-router-dom'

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
  const title = TITLES[pathname] ?? 'OmniFin'

  return (
    <header
      style={{
        height: '56px',
        display: 'flex',
        alignItems: 'center',
        padding: '0 1.5rem',
        borderBottom: '1px solid var(--color-border)',
        background: 'var(--color-surface)',
        flexShrink: 0,
      }}
    >
      <h1 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-text)' }}>{title}</h1>
    </header>
  )
}
