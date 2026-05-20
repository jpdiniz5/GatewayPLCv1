import React, { useState, useEffect, useCallback } from 'react'
import { Plus, Edit2, Trash2, Power, PowerOff, RefreshCw } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { StatusLED } from '../components/ui/StatusLED'
import {
  getDevices,
  addDevice,
  updateDevice,
  deleteDevice,
  connectDevice,
  disconnectDevice,
} from '../api/devices'
import type { Device, DeviceCreateData } from '../api/devices'
import { useDataStore } from '../store/dataStore'

const PROTOCOLS = ['S7', 'MODBUS', 'MQTT', 'OPCUA', 'ETHERNETIP'] as const

function protocolVariant(p: string): 'info' | 'success' | 'warning' | 'default' {
  switch (p) {
    case 'S7': return 'info'
    case 'MODBUS': return 'success'
    case 'MQTT': return 'warning'
    default: return 'default'
  }
}

function protocolLabel(p: string): string {
  switch (p) {
    case 'S7': return 'Siemens S7'
    case 'MODBUS': return 'Modbus TCP'
    case 'MQTT': return 'MQTT'
    case 'OPCUA': return 'OPC UA'
    case 'ETHERNETIP': return 'EtherNet/IP'
    default: return p
  }
}

function deviceLEDStatus(s: string): 'connected' | 'error' | 'offline' | 'connecting' {
  switch (s) {
    case 'CONNECTED': return 'connected'
    case 'ERROR': return 'error'
    case 'CONNECTING': return 'connecting'
    default: return 'offline'
  }
}

const emptyForm: DeviceCreateData = {
  name: '',
  protocol: 'S7',
  ip: '',
  port: 102,
  rack: 0,
  slot: 1,
  description: '',
}

interface DeviceModalProps {
  device: Device | null
  onClose: () => void
  onSave: (data: DeviceCreateData) => Promise<void>
}

function DeviceModal({ device, onClose, onSave }: DeviceModalProps) {
  const [form, setForm] = useState<DeviceCreateData>(device ? {
    name: device.name,
    protocol: device.protocol,
    ip: device.ip,
    port: device.port,
    rack: device.rack,
    slot: device.slot,
    description: device.description,
  } : emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const DEFAULT_PORTS: Record<string, number> = { S7: 102, MODBUS: 502, MQTT: 1883, OPCUA: 4840, ETHERNETIP: 44818 }

  const set = (k: keyof DeviceCreateData, v: string | number) =>
    setForm((f) => {
      const next = { ...f, [k]: v }
      if (k === 'protocol') next.port = DEFAULT_PORTS[v as string] ?? 102
      return next
    })

  const handleSave = async () => {
    if (!form.name || !form.ip) {
      setError('Nome e IP são obrigatórios')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSave(form)
      onClose()
    } catch (e: unknown) {
      const detail = (e as { response?: { data?: { detail?: string } } }).response?.data?.detail
      setError(detail || (e instanceof Error ? e.message : 'Erro ao salvar'))
    } finally {
      setSaving(false)
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '8px 12px',
    background: 'var(--bg-surface-2)',
    border: '1px solid var(--border-light)',
    borderRadius: '6px',
    color: 'var(--text-primary)',
    fontSize: '13px',
    fontFamily: 'inherit',
    boxSizing: 'border-box',
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          borderRadius: '12px',
          width: '480px',
          maxHeight: '90vh',
          overflowY: 'auto',
          animation: 'fadeIn 0.2s ease-out',
        }}
      >
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border)',
            fontWeight: 600,
            fontSize: '15px',
            color: 'var(--text-primary)',
          }}
        >
          {device ? 'Editar Dispositivo' : 'Adicionar Dispositivo'}
        </div>

        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {error && (
            <div
              style={{
                padding: '8px 12px',
                background: 'rgba(239,68,68,0.1)',
                border: '1px solid rgba(239,68,68,0.3)',
                borderRadius: '6px',
                color: '#ef4444',
                fontSize: '13px',
              }}
            >
              {error}
            </div>
          )}

          <div>
            <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>
              Nome *
            </label>
            <input style={inputStyle} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Ex: CLP Principal" />
          </div>

          <div>
            <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>
              Protocolo *
            </label>
            <select
              style={{ ...inputStyle, cursor: 'pointer' }}
              value={form.protocol}
              onChange={(e) => set('protocol', e.target.value)}
            >
              {PROTOCOLS.map((p) => (
                <option key={p} value={p}>{protocolLabel(p)}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '12px' }}>
            <div>
              <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>
                Endereço IP *
              </label>
              <input style={inputStyle} value={form.ip} onChange={(e) => set('ip', e.target.value)} placeholder="192.168.0.1" />
            </div>
            <div>
              <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>
                Porta
              </label>
              <input
                style={{ ...inputStyle, width: '90px' }}
                type="number"
                value={form.port}
                onChange={(e) => set('port', Number(e.target.value))}
              />
            </div>
          </div>

          {form.protocol === 'S7' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>
                  Rack
                </label>
                <input style={inputStyle} type="number" value={form.rack ?? 0} onChange={(e) => set('rack', Number(e.target.value))} />
              </div>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>
                  Slot
                </label>
                <input style={inputStyle} type="number" value={form.slot ?? 1} onChange={(e) => set('slot', Number(e.target.value))} />
              </div>
            </div>
          )}

          <div>
            <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>
              Descrição
            </label>
            <textarea
              style={{ ...inputStyle, resize: 'vertical', minHeight: '60px' }}
              value={form.description ?? ''}
              onChange={(e) => set('description', e.target.value)}
              placeholder="Descrição opcional"
            />
          </div>
        </div>

        <div
          style={{
            padding: '14px 20px',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '10px',
          }}
        >
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" loading={saving} onClick={handleSave}>
            {device ? 'Salvar Alterações' : 'Adicionar'}
          </Button>
        </div>
      </div>
    </div>
  )
}

export function Devices() {
  const { setDevices: setStoreDevices } = useDataStore()
  const [devices, setDevices] = useState<Device[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modal, setModal] = useState<'add' | Device | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<Device | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const syncDevices = (list: Device[]) => {
    setDevices(list)
    setStoreDevices(list)
  }

  const fetchDevices = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await getDevices()
      syncDevices(data)
    } catch {
      const demo: Device[] = [
        { id: 'clp_1', name: 'CLP 1 - Siemens S7-1500', protocol: 'S7', ip: '192.168.0.10', port: 102, rack: 0, slot: 1, status: 'CONNECTED', tag_count: 24, description: 'CLP Principal' },
        { id: 'sensor_network', name: 'Sensor Network - Modbus', protocol: 'MODBUS', ip: '192.168.0.20', port: 502, status: 'CONNECTED', tag_count: 16, description: 'Rede de sensores' },
        { id: 'mqtt_broker', name: 'IoT MQTT Broker', protocol: 'MQTT', ip: '192.168.0.30', port: 1883, status: 'DISCONNECTED', tag_count: 8, description: 'Broker MQTT' },
      ]
      syncDevices(demo)
    } finally {
      setLoading(false)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { fetchDevices() }, [fetchDevices])

  const handleSave = async (data: DeviceCreateData) => {
    if (modal === 'add') {
      const dev = await addDevice(data)
      const next = [...devices, dev]
      syncDevices(next)
    } else if (typeof modal === 'object' && modal) {
      const dev = await updateDevice(modal.id, data)
      const next = devices.map((d) => (d.id === dev.id ? dev : d))
      syncDevices(next)
    }
  }

  const handleDelete = async (device: Device) => {
    try {
      await deleteDevice(device.id)
      const next = devices.filter((d) => d.id !== device.id)
      syncDevices(next)
    } catch {
      setError('Erro ao excluir dispositivo')
    }
    setDeleteConfirm(null)
  }

  const handleConnect = async (device: Device) => {
    setActionLoading(device.id)
    try {
      if (device.status === 'CONNECTED') {
        await disconnectDevice(device.id)
        setDevices((prev) => prev.map((d) => d.id === device.id ? { ...d, status: 'DISCONNECTED' } : d))
      } else {
        await connectDevice(device.id)
        setDevices((prev) => prev.map((d) => d.id === device.id ? { ...d, status: 'CONNECTING' } : d))
      }
    } catch {
      // ignore
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Dispositivos
          </h1>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
            {devices.length} dispositivo(s) configurado(s)
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Button variant="ghost" size="sm" icon={<RefreshCw size={14} />} onClick={fetchDevices} loading={loading}>
            Atualizar
          </Button>
          <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setModal('add')}>
            Adicionar Dispositivo
          </Button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '10px 14px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '6px', color: '#ef4444', fontSize: '13px' }}>
          {error}
        </div>
      )}

      <Card>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <div style={{ display: 'inline-block', width: '24px', height: '24px', border: '2px solid var(--accent-primary)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            <div style={{ marginTop: '8px', fontSize: '13px' }}>Carregando dispositivos...</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: 'var(--bg-surface-2)' }}>
                  {['Nome', 'Protocolo', 'Endereço IP', 'Porta', 'Status', 'Tags', 'Ações'].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: '10px 12px',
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
                {devices.map((device, idx) => (
                  <tr
                    key={device.id}
                    style={{
                      background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)',
                      borderBottom: '1px solid rgba(45,55,72,0.5)',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.04)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)')}
                  >
                    <td style={{ padding: '12px 12px' }}>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{device.name}</div>
                      {device.description && (
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{device.description}</div>
                      )}
                    </td>
                    <td style={{ padding: '12px 12px' }}>
                      <Badge variant={protocolVariant(device.protocol)}>{protocolLabel(device.protocol)}</Badge>
                    </td>
                    <td style={{ padding: '12px 12px', fontFamily: 'monospace', color: 'var(--text-secondary)' }}>
                      {device.ip}
                    </td>
                    <td style={{ padding: '12px 12px', fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                      {device.port}
                    </td>
                    <td style={{ padding: '12px 12px' }}>
                      <StatusLED
                        status={deviceLEDStatus(device.status)}
                        label={device.status}
                      />
                    </td>
                    <td style={{ padding: '12px 12px', color: 'var(--text-secondary)', textAlign: 'center' }}>
                      {device.tag_count}
                    </td>
                    <td style={{ padding: '12px 12px' }}>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <Button
                          size="sm"
                          variant={device.status === 'CONNECTED' ? 'danger' : 'primary'}
                          icon={device.status === 'CONNECTED' ? <PowerOff size={12} /> : <Power size={12} />}
                          loading={actionLoading === device.id}
                          onClick={() => handleConnect(device)}
                        >
                          {device.status === 'CONNECTED' ? 'Desconectar' : 'Conectar'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Edit2 size={12} />}
                          onClick={() => setModal(device)}
                        />
                        <Button
                          size="sm"
                          variant="danger"
                          icon={<Trash2 size={12} />}
                          onClick={() => setDeleteConfirm(device)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {devices.length === 0 && (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                Nenhum dispositivo configurado. Clique em "Adicionar Dispositivo" para começar.
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Device Modal */}
      {modal !== null && (
        <DeviceModal
          device={modal === 'add' ? null : modal}
          onClose={() => setModal(null)}
          onSave={handleSave}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
        >
          <div
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              borderRadius: '12px',
              padding: '24px',
              width: '360px',
            }}
          >
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '12px' }}>
              Confirmar Exclusão
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
              Tem certeza que deseja excluir o dispositivo{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{deleteConfirm.name}</strong>?
              Esta ação não pode ser desfeita.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <Button variant="ghost" onClick={() => setDeleteConfirm(null)}>Cancelar</Button>
              <Button variant="danger" onClick={() => handleDelete(deleteConfirm)}>Excluir</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
