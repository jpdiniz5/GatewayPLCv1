import React from 'react'

interface CardProps {
  title?: string
  headerActions?: React.ReactNode
  children: React.ReactNode
  style?: React.CSSProperties
  className?: string
  padding?: number | string
}

export function Card({ title, headerActions, children, style, padding = 16 }: CardProps) {
  return (
    <div
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        borderRadius: '8px',
        overflow: 'hidden',
        ...style,
      }}
    >
      {(title || headerActions) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-surface-2)',
          }}
        >
          {title && (
            <h3
              style={{
                fontSize: '13px',
                fontWeight: 600,
                color: 'var(--text-secondary)',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                margin: 0,
              }}
            >
              {title}
            </h3>
          )}
          {headerActions && (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {headerActions}
            </div>
          )}
        </div>
      )}
      <div style={{ padding }}>
        {children}
      </div>
    </div>
  )
}
