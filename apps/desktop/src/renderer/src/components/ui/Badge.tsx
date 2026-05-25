import { CSSProperties, ReactNode } from 'react'

type BadgeVariant = 'positive' | 'negative' | 'neutral' | 'accent' | 'warning'

interface BadgeProps {
  variant?: BadgeVariant
  children: ReactNode
  style?: CSSProperties
}

const colors: Record<BadgeVariant, { bg: string; color: string }> = {
  positive: { bg: 'rgba(16,185,129,0.15)',  color: 'var(--color-positive)' },
  negative: { bg: 'rgba(239,68,68,0.15)',   color: 'var(--color-negative)' },
  neutral:  { bg: 'rgba(107,114,128,0.15)', color: 'var(--color-muted)'    },
  accent:   { bg: 'rgba(0,200,150,0.15)',   color: 'var(--color-accent)'   },
  warning:  { bg: 'rgba(245,158,11,0.15)',  color: 'var(--color-warning)'  },
}

export default function Badge({ variant = 'neutral', children, style }: BadgeProps) {
  const { bg, color } = colors[variant]
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '0.15rem 0.5rem',
        borderRadius: '9999px',
        fontSize: '0.7rem',
        fontWeight: 600,
        background: bg,
        color,
        ...style,
      }}
    >
      {children}
    </span>
  )
}
