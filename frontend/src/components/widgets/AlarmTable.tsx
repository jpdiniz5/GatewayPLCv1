import React from 'react'
import { format } from 'date-fns'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import type { Alarm } from '../../api/alarms'

interface AlarmTableProps {
  alarms: Alarm[]
  onAcknowledge?: (id: number) => void
  maxRows?: number
  showAcknowledge?: boolean
}

function severityVariant(severity: string) {
  switch (severity) {
    case 'EMERGENCY': return 'danger'
    case 'CRITICAL': return 'danger'
    case 'WARNING': return 'warning'
    default: return 'default'
  }
}

function stateVariant(state: string) {
  switch (state) {
    case 'ACTIVE': return 'danger'
    case 'ACKNOWLEDGED': return 'warning'
    case 'CLEARED': return 'success'
    default: return 'default'
  }
}

export function AlarmTable({ alarms, onAcknowledge, maxRows = 10, showAcknowledge = true }: AlarmTableProps) {
  const rows = alarms.slice(0, maxRows)

  if (rows.length === 0) {
    return (
      <div
        style={{
          textAlign: 'center',
          padding: '24px',
          color: 'var(--text-muted)',
          fontSize: '13px',
        }}
      >
        Nenhum alarme ativo
      </div>
    )
  }

  return (
    <div style={{ overflowX: 'auto', maxHeight: '320px', overflowY: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
        <thead>
          <tr
            style={{
              position: 'sticky',
              top: 0,
              background: 'var(--bg-surface-2)',
              zIndex: 1,
            }}
          >
            {['Hora', 'Dispositivo', 'Tag', 'Severidade', 'Mensagem', 'Estado', ...(showAcknowledge ? [''] : [])].map((h) => (
              <th
                key={h}
                style={{
                  padding: '8px 10px',
                  textAlign: 'left',
                  color: 'var(--text-muted)',
                  fontWeight: 600,
                  fontSize: '11px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  borderBottom: '1px solid var(--border)',
                  whiteSpace: 'nowrap',
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((alarm, idx) => (
            <tr
              key={alarm.id}
              style={{
                background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)',
                borderBottom: '1px solid rgba(45,55,72,0.5)',
              }}
            >
              <td style={{ padding: '7px 10px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                {(() => {
                  try {
                    return format(new Date(alarm.triggered_at), 'dd/MM HH:mm:ss')
                  } catch {
                    return alarm.triggered_at
                  }
                })()}
              </td>
              <td style={{ padding: '7px 10px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                {alarm.device_name}
              </td>
              <td style={{ padding: '7px 10px', color: 'var(--text-primary)', fontFamily: 'monospace' }}>
                {alarm.tag_name}
              </td>
              <td style={{ padding: '7px 10px' }}>
                <Badge variant={severityVariant(alarm.severity) as 'success' | 'warning' | 'danger' | 'info' | 'default'}>
                  {alarm.severity}
                </Badge>
              </td>
              <td style={{ padding: '7px 10px', color: 'var(--text-secondary)', maxWidth: '200px' }}>
                <span
                  title={alarm.message}
                  style={{
                    display: 'block',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {alarm.message}
                </span>
              </td>
              <td style={{ padding: '7px 10px' }}>
                <Badge variant={stateVariant(alarm.state) as 'success' | 'warning' | 'danger' | 'info' | 'default'}>
                  {alarm.state}
                </Badge>
              </td>
              {showAcknowledge && (
                <td style={{ padding: '7px 10px' }}>
                  {alarm.state === 'ACTIVE' && onAcknowledge && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onAcknowledge(alarm.id)}
                      style={{ fontSize: '11px', padding: '2px 8px', height: '22px' }}
                    >
                      ACK
                    </Button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
