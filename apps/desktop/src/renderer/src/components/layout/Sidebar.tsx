import { NavLink } from 'react-router-dom'

const links = [
  { to: '/dashboard',    label: 'Dashboard',      icon: '📊' },
  { to: '/accounts',     label: 'Accounts',        icon: '🏦' },
  { to: '/transactions', label: 'Transactions',    icon: '💳' },
  { to: '/groups',       label: 'Expense Groups',  icon: '👥' },
  { to: '/portfolio',    label: 'Portfolio',       icon: '📈' },
  { to: '/assets',       label: 'Assets',          icon: '🏠' },
  { to: '/goals',        label: 'Goals',           icon: '🎯' },
  { to: '/news',         label: 'Market News',     icon: '📰' },
  { to: '/agent',        label: 'AI Agent',        icon: '🤖' },
  { to: '/support',      label: 'Help Center',     icon: '❓' },
]

export default function Sidebar(): React.JSX.Element {
  return (
    <aside
      style={{
        width: '220px',
        minHeight: '100vh',
        background: 'var(--color-surface)',
        borderRight: '1px solid var(--color-border)',
        display: 'flex',
        flexDirection: 'column',
        padding: '1.5rem 0',
        flexShrink: 0,
      }}
    >
      <div style={{ padding: '0 1.25rem 1.5rem', borderBottom: '1px solid var(--color-border)' }}>
        <span style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--color-accent)', letterSpacing: '-0.5px' }}>
          Omni<span style={{ color: 'var(--color-text)' }}>Fin</span>
        </span>
      </div>

      <nav style={{ padding: '0.75rem 0', flex: 1 }}>
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            style={({ isActive }) => ({
              display: 'flex',
              alignItems: 'center',
              gap: '0.625rem',
              padding: '0.5rem 1.25rem',
              fontSize: '0.875rem',
              fontWeight: isActive ? 600 : 400,
              color: isActive ? 'var(--color-accent)' : 'var(--color-muted)',
              background: isActive ? 'rgba(0,200,150,0.08)' : 'transparent',
              borderLeft: isActive ? '2px solid var(--color-accent)' : '2px solid transparent',
              textDecoration: 'none',
              transition: 'color 0.15s, background 0.15s',
            })}
          >
            <span style={{ fontSize: '1rem' }}>{l.icon}</span>
            {l.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
