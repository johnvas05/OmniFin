import { ButtonHTMLAttributes, forwardRef } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
}

const base: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.375rem',
  fontWeight: 500,
  borderRadius: '0.375rem',
  border: 'none',
  cursor: 'pointer',
  transition: 'opacity 0.15s, background 0.15s',
  whiteSpace: 'nowrap',
  fontFamily: 'inherit',
}

const variants: Record<Variant, React.CSSProperties> = {
  primary:   { background: 'var(--color-accent)',   color: '#0f1117' },
  secondary: { background: 'var(--color-border)',   color: 'var(--color-text)' },
  ghost:     { background: 'transparent',           color: 'var(--color-muted)', border: '1px solid var(--color-border)' },
  danger:    { background: 'var(--color-danger)',   color: '#fff' },
}

const sizes: Record<Size, React.CSSProperties> = {
  sm: { fontSize: '0.75rem',  padding: '0.3rem 0.75rem',  height: '1.875rem' },
  md: { fontSize: '0.875rem', padding: '0.5rem 1rem',     height: '2.25rem' },
  lg: { fontSize: '1rem',     padding: '0.625rem 1.25rem', height: '2.75rem' },
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading, disabled, children, style, ...props }, ref) => {
    const isDisabled = disabled || loading
    return (
      <button
        ref={ref}
        disabled={isDisabled}
        style={{
          ...base,
          ...variants[variant],
          ...sizes[size],
          opacity: isDisabled ? 0.5 : 1,
          cursor: isDisabled ? 'not-allowed' : 'pointer',
          ...style,
        }}
        {...props}
      >
        {loading ? <span style={{ fontSize: '0.75em' }}>⏳</span> : null}
        {children}
      </button>
    )
  }
)
Button.displayName = 'Button'

export default Button
