import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Landmark,
  ArrowLeftRight,
  Users,
  TrendingUp,
  Building2,
  Target,
  Newspaper,
  Sparkles,
  LifeBuoy,
  FileDown,
  type LucideIcon,
} from 'lucide-react'

const links: { to: string; label: string; Icon: LucideIcon }[] = [
  { to: '/dashboard',    label: 'Dashboard',     Icon: LayoutDashboard },
  { to: '/accounts',     label: 'Accounts',       Icon: Landmark        },
  { to: '/transactions', label: 'Transactions',   Icon: ArrowLeftRight  },
  { to: '/groups',       label: 'Expense Groups', Icon: Users           },
  { to: '/portfolio',    label: 'Portfolio',      Icon: TrendingUp      },
  { to: '/assets',       label: 'Assets',         Icon: Building2       },
  { to: '/goals',        label: 'Goals',          Icon: Target          },
  { to: '/news',         label: 'Market News',    Icon: Newspaper       },
  { to: '/agent',        label: 'AI Agent',       Icon: Sparkles        },
  { to: '/export',       label: 'Export Report',  Icon: FileDown        },
  { to: '/support',      label: 'Help Center',    Icon: LifeBuoy        },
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
        {links.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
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
            <Icon size={16} strokeWidth={1.75} />
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
