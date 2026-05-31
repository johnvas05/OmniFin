import { useEffect, useState } from 'react'

export type ToastVariant = 'error' | 'warning' | 'info' | 'success'

interface ToastProps {
  message: string
  variant?: ToastVariant
  /** Auto-dismiss duration in ms, default 4000 */
  duration?: number
  onClose: () => void
}

const variantConfig: Record<ToastVariant, { bg: string; border: string; icon: string; color: string }> = {
  error:   { bg: 'rgba(255,80,80,0.12)', border: 'rgba(255,80,80,0.4)',   icon: '⚠',  color: '#ff5050' },
  warning: { bg: 'rgba(255,180,50,0.12)', border: 'rgba(255,180,50,0.4)', icon: '⚠',  color: '#ffb432' },
  info:    { bg: 'rgba(80,160,255,0.12)', border: 'rgba(80,160,255,0.4)', icon: 'ℹ',  color: '#50a0ff' },
  success: { bg: 'rgba(0,200,150,0.12)',  border: 'rgba(0,200,150,0.4)',  icon: '✓',  color: '#00c896' },
}

export default function Toast({ message, variant = 'error', duration = 4000, onClose }: ToastProps) {
  const [visible, setVisible] = useState(false)
  const cfg = variantConfig[variant]

  useEffect(() => {
    // Trigger enter animation
    requestAnimationFrame(() => setVisible(true))
    const timer = setTimeout(() => {
      setVisible(false)
      setTimeout(onClose, 300) // wait for exit animation
    }, duration)
    return () => clearTimeout(timer)
  }, [duration, onClose])

  return (
    <div
      style={{
        position: 'fixed',
        top: '1.25rem',
        right: '1.25rem',
        zIndex: 9999,
        maxWidth: 400,
        padding: '0.8rem 1rem',
        borderRadius: '0.6rem',
        background: cfg.bg,
        border: `1.5px solid ${cfg.border}`,
        backdropFilter: 'blur(12px)',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '0.6rem',
        boxShadow: '0 8px 32px rgba(0,0,0,0.25)',
        transform: visible ? 'translateX(0)' : 'translateX(120%)',
        opacity: visible ? 1 : 0,
        transition: 'transform 0.3s cubic-bezier(0.4,0,0.2,1), opacity 0.3s ease',
      }}
    >
      <span style={{ fontSize: '1rem', lineHeight: 1.4, color: cfg.color, flexShrink: 0 }}>
        {cfg.icon}
      </span>
      <span style={{ fontSize: '0.82rem', lineHeight: 1.5, color: 'var(--color-text)', fontWeight: 500, flex: 1 }}>
        {message}
      </span>
      <button
        onClick={() => { setVisible(false); setTimeout(onClose, 300) }}
        style={{
          background: 'none',
          border: 'none',
          color: 'var(--color-muted)',
          cursor: 'pointer',
          fontSize: '0.75rem',
          padding: '0 0.15rem',
          lineHeight: 1,
          flexShrink: 0,
        }}
      >
        ✕
      </button>
    </div>
  )
}
