import * as RadixSelect from '@radix-ui/react-select'
import { CSSProperties } from 'react'

export interface SelectOption {
  value: string
  label: string
}

interface SelectProps {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  label?: string
  error?: string
  style?: CSSProperties
}

export default function Select({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  label,
  error,
  style,
}: SelectProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', ...style }}>
      {label && (
        <label style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-muted)' }}>
          {label}
        </label>
      )}
      <RadixSelect.Root value={value} onValueChange={onChange}>
        <RadixSelect.Trigger
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--color-bg)',
            border: `1px solid ${error ? 'var(--color-danger)' : 'var(--color-border)'}`,
            borderRadius: '0.375rem',
            padding: '0.5rem 0.75rem',
            fontSize: '0.875rem',
            color: value ? 'var(--color-text)' : 'var(--color-muted)',
            cursor: 'pointer',
            outline: 'none',
            width: '100%',
            fontFamily: 'inherit',
          }}
        >
          <RadixSelect.Value placeholder={placeholder} />
          <RadixSelect.Icon style={{ color: 'var(--color-muted)', fontSize: '0.75rem' }}>
            ▾
          </RadixSelect.Icon>
        </RadixSelect.Trigger>

        <RadixSelect.Portal>
          <RadixSelect.Content
            position="popper"
            sideOffset={4}
            style={{
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: '0.5rem',
              padding: '0.25rem',
              zIndex: 100,
              minWidth: 'var(--radix-select-trigger-width)',
              maxHeight: '16rem',
              overflowY: 'auto',
              boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
            }}
          >
            <RadixSelect.Viewport>
              {options.map((opt) => (
                <RadixSelect.Item
                  key={opt.value}
                  value={opt.value}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '0.45rem 0.75rem',
                    fontSize: '0.875rem',
                    color: 'var(--color-text)',
                    borderRadius: '0.25rem',
                    cursor: 'pointer',
                    outline: 'none',
                    userSelect: 'none',
                  }}
                  onFocus={(e) => { e.currentTarget.style.background = 'var(--color-border)' }}
                  onBlur={(e)  => { e.currentTarget.style.background = 'transparent' }}
                >
                  <RadixSelect.ItemText>{opt.label}</RadixSelect.ItemText>
                </RadixSelect.Item>
              ))}
            </RadixSelect.Viewport>
          </RadixSelect.Content>
        </RadixSelect.Portal>
      </RadixSelect.Root>
      {error && (
        <span style={{ fontSize: '0.75rem', color: 'var(--color-danger)' }}>{error}</span>
      )}
    </div>
  )
}
