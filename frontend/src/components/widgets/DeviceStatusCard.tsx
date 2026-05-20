import React from 'react'
import { Server } from 'lucide-react'
import { Badge } from '../ui/Badge'
import { StatusLED } from '../ui/StatusLED'
import type { Device } from '../../api/devices'

interface DeviceStatusCardProps {
  device: Device
}

function protocolVariant(protocol: string): 'info' | 'success' | 'warning' | 'default' {
  switch (protocol) {
    case 'S7': return 'info'
    case 'MODBUS': return 'success'
    case 'MQTT': return 'warning'
    default: return 'default'
  }
}

function protocolLabel(protocol: string): string {
  switch (protocol) {
    case 'S7': return 'Siemens S7'
    case 'MODBUS': return 'Modbus TCP'
    case 'MQTT': return 'MQTT'
    case 'OPCUA': return 'OPC UA'
    case 'ETHERNETIP': return 'EtherNet/IP'
    default: return protocol
  }
}

function deviceStatus(status: string): 'connected' | 'error' | 'offline' | 'connecting' {
  switch (status) {
    case 'CONNECTED': return 'connected'
    case 'ERROR': return 'error'
    case 'CONNECTING': return 'connecting'
    default: return 'offline'
  }
}

export function DeviceStatusCard({ device }: DeviceStatusCardProps) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '10px 12px',
        background: 'var(--bg-surface-2)',
        borderRadius: '6px',
        border: '1px solid var(--border)',
      }}
    >
      {/* Icon */}
      <div
        style={{
          width: '36px',
          height: '36px',
          borderRadius: '8px',
          background: 'rgba(37,99,235,0.1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <Server size={18} color="var(--accent-secondary)" />
      </div>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: '13px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            marginBottom: '3px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {device.name}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <Badge variant={protocolVariant(device.protocol)}>
            {protocolLabel(device.protocol)}
          </Badge>
          <span
            style={{
              fontSize: '11px',
              color: 'var(--text-muted)',
              fontFamily: 'monospace',
            }}
          >
            {device.ip}:{device.port}
          </span>
        </div>
      </div>

      {/* Status + Tags */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: '4px',
          flexShrink: 0,
        }}
      >
        <StatusLED status={deviceStatus(device.status)} />
        <span
          style={{
            fontSize: '11px',
            color: 'var(--text-muted)',
          }}
        >
          {device.tag_count} tags
        </span>
      </div>
    </div>
  )
}
