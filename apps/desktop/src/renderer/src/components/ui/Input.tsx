import { InputHTMLAttributes, forwardRef } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

const Input = forwardRef<HTMLInputElement, InputProps>(({ label, error, style, ...props }, ref) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
      {label && (
        <label
          style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-muted)' }}
        >
          {label}
        </label>
      )}
      <input
        ref={ref}
        style={{
          background: 'var(--color-bg)',
          border: `1px solid ${error ? 'var(--color-danger)' : 'var(--color-border)'}`,
          borderRadius: '0.375rem',
          padding: '0.5rem 0.75rem',
          fontSize: '0.875rem',
          color: 'var(--color-text)',
          outline: 'none',
          width: '100%',
          fontFamily: 'inherit',
          ...style,
        }}
        {...props}
      />
      {error && (
        <span style={{ fontSize: '0.75rem', color: 'var(--color-danger)' }}>{error}</span>
      )}
    </div>
  )
})
Input.displayName = 'Input'

export default Input
