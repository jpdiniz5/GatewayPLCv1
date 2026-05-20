import React from 'react'

type LEDStatus = 'connected' | 'error' | 'warning' | 'offline' | 'connecting'

interface StatusLEDProps {
  status: LEDStatus
  label?: string
  pulse?: boolean
  size?: number
}

const statusColors: Record<LEDStatus, string> = {
  connected: '#10b981',
  error: '#ef4444',
  warning: '#f59e0b',
  offline: '#64748b',
  connecting: '#3b82f6',
}

const statusGlows: Record<LEDStatus, string> = {
  connected: 'rgba(16, 185, 129, 0.5)',
  error: 'rgba(239, 68, 68, 0.5)',
  warning: 'rgba(245, 158, 11, 0.5)',
  offline: 'transparent',
  connecting: 'rgba(59, 130, 246, 0.5)',
}

export function StatusLED({ status, label, pulse, size = 8 }: StatusLEDProps) {
  const color = statusColors[status]
  const glow = statusGlows[status]
  const shouldPulse = pulse ?? (status === 'connected' || status === 'connecting')

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
      }}
    >
      <span
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '50%',
          background: color,
          boxShadow: `0 0 ${size}px ${glow}`,
          display: 'inline-block',
          flexShrink: 0,
          animation: shouldPulse ? 'pulse 2s ease-in-out infinite' : 'none',
        }}
      />
      {label && (
        <span
          style={{
            fontSize: '12px',
            color: color,
            fontWeight: 500,
            letterSpacing: '0.03em',
          }}
        >
          {label}
        </span>
      )}
    </span>
  )
}
