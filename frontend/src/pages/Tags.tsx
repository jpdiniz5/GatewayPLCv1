import React, { useState, useEffect, useCallback } from 'react'
import { RefreshCw, Plus, Edit2, Trash2, PenLine } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { getTags, writeTag, addTag, updateTag, deleteTag } from '../api/tags'
import { getDevices } from '../api/devices'
import type { Tag, TagCreateData } from '../api/tags'
import type { Device } from '../api/devices'
import { useDataStore } from '../store/dataStore'
import { useAuthStore } from '../store/authStore'
import { format } from 'date-fns'

function qualityVariant(q: string): 'success' | 'danger' | 'warning' {
  switch (q) {
    case 'GOOD': return 'success'
    case 'BAD': return 'danger'
    default: return 'warning'
  }
}

function formatValue(v: Tag['value']): string {
  if (v === null || v === undefined) return '--'
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'
  if (typeof v === 'number') return v % 1 === 0 ? String(v) : v.toFixed(3)
  return String(v)
}

interface WriteValueModalProps {
  tag: Tag
  onClose: () => void
  onWrite: (value: number | string | boolean) => Promise<void>
}

function WriteValueModal({ tag, onClose, onWrite }: WriteValueModalProps) {
  const [value, setValue] = useState(String(tag.value ?? ''))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleWrite = async () => {
    setLoading(true)
    setError(null)
    try {
      const parsed =
        value === 'true' ? true : value === 'false' ? false : isNaN(Number(value)) ? value : Number(value)
      await onWrite(parsed)
      onClose()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erro ao escrever valor')
    } finally {
      setLoading(false)
    }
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
          width: '360px',
          animation: 'fadeIn 0.2s ease-out',
        }}
      >
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', fontWeight: 600, fontSize: '15px', color: 'var(--text-primary)' }}>
          Escrever Valor
        </div>
        <div style={{ padding: '20px' }}>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '16px' }}>
            Tag: <span style={{ color: 'var(--text-primary)', fontFamily: 'monospace' }}>{tag.tag_name}</span>
            {' '}— Valor atual: <span style={{ color: 'var(--accent-secondary)', fontFamily: 'monospace' }}>{formatValue(tag.value)} {tag.unit}</span>
          </div>
          {error && (
            <div style={{ padding: '8px 12px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '6px', color: '#ef4444', fontSize: '13px', marginBottom: '12px' }}>
              {error}
            </div>
          )}
          <input
            style={{
              width: '100%',
              padding: '10px 12px',
              background: 'var(--bg-surface-2)',
              border: '1px solid var(--border-light)',
              borderRadius: '6px',
              color: 'var(--text-primary)',
              fontSize: '14px',
              fontFamily: 'monospace',
              boxSizing: 'border-box',
            }}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Novo valor"
            autoFocus
            onKeyDown={(e) => e.key === 'Enter' && handleWrite()}
          />
        </div>
        <div style={{ padding: '14px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" loading={loading} onClick={handleWrite}>Escrever</Button>
        </div>
      </div>
    </div>
  )
}

interface TagModalProps {
  tag: Tag | null
  devices: Device[]
  onClose: () => void
  onSave: (data: TagCreateData) => Promise<void>
}

function TagModal({ tag, devices, onClose, onSave }: TagModalProps) {
  const [form, setForm] = useState<TagCreateData>(
    tag
      ? {
          device_id: tag.device_id,
          tag_name: tag.tag_name,
          address: tag.address || '',
          data_type: tag.data_type || 'REAL',
          unit: tag.unit || '',
          description: tag.description || '',
          alarm_high: tag.alarm_high,
          alarm_low: tag.alarm_low,
          read_only: tag.read_only ?? true,
          scan_rate_ms: 500,
        }
      : {
          device_id: devices[0]?.id ?? '',
          tag_name: '',
          address: '',
          db_number: 1,
          byte_offset: 0,
          bit_offset: 0,
          data_type: 'REAL',
          unit: '',
          description: '',
          read_only: true,
          scan_rate_ms: 500,
        }
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = (k: keyof TagCreateData, v: string | number | boolean | undefined | null) =>
    setForm((f) => ({ ...f, [k]: v }))

  const selectedDevice = devices.find((d) => d.id === form.device_id)
  const protocol = selectedDevice?.protocol ?? 'S7'
  const isS7 = protocol === 'S7'
  const isModbus = protocol === 'MODBUS'
  const isMqtt = protocol === 'MQTT'
  const isBool = form.data_type === 'BOOL'

  const handleSave = async () => {
    if (!form.tag_name) { setError('Nome da tag é obrigatório'); return }
    if (!form.device_id) { setError('Selecione um dispositivo'); return }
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

  const labelStyle: React.CSSProperties = {
    fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase',
  }

  const sectionStyle: React.CSSProperties = {
    padding: '10px 12px',
    background: 'rgba(37,99,235,0.06)',
    border: '1px solid rgba(37,99,235,0.15)',
    borderRadius: '8px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  }

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '12px', width: '520px', maxHeight: '92vh', overflowY: 'auto', animation: 'fadeIn 0.2s ease-out' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', fontWeight: 600, fontSize: '15px', color: 'var(--text-primary)' }}>
          {tag ? 'Editar Tag' : 'Adicionar Tag'}
        </div>

        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {error && <div style={{ padding: '8px 12px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '6px', color: '#ef4444', fontSize: '13px' }}>{error}</div>}

          {/* Dispositivo + Nome */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Dispositivo *</label>
              <select style={{ ...inputStyle, cursor: 'pointer' }} value={form.device_id} onChange={(e) => set('device_id', e.target.value)}>
                {devices.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.protocol})</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Nome da Tag *</label>
              <input style={inputStyle} value={form.tag_name} onChange={(e) => set('tag_name', e.target.value)} placeholder="pressao_linha_1" />
            </div>
          </div>

          {/* Tipo de dado + Unidade */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Tipo de Dado</label>
              <select style={{ ...inputStyle, cursor: 'pointer' }} value={form.data_type || 'REAL'} onChange={(e) => set('data_type', e.target.value)}>
                {['BOOL', 'BYTE', 'INT', 'DINT', 'REAL', 'STRING', 'WORD', 'DWORD'].map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Unidade</label>
              <input style={inputStyle} value={form.unit || ''} onChange={(e) => set('unit', e.target.value)} placeholder="bar, %, °C, rpm..." />
            </div>
          </div>

          {/* === S7 (Snap7) específico === */}
          {isS7 && (
            <div style={sectionStyle}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--accent-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Endereçamento Siemens S7
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>DB Number</label>
                  <input style={inputStyle} type="number" min={1} value={form.db_number ?? 1} onChange={(e) => set('db_number', Number(e.target.value))} placeholder="1" />
                </div>
                <div>
                  <label style={labelStyle}>Byte Offset</label>
                  <input style={inputStyle} type="number" min={0} value={form.byte_offset ?? 0} onChange={(e) => set('byte_offset', Number(e.target.value))} placeholder="0" />
                </div>
                <div>
                  <label style={{ ...labelStyle, color: isBool ? 'var(--text-muted)' : 'rgba(100,116,139,0.4)' }}>Bit Offset</label>
                  <input
                    style={{ ...inputStyle, opacity: isBool ? 1 : 0.4 }}
                    type="number" min={0} max={7}
                    value={form.bit_offset ?? 0}
                    onChange={(e) => set('bit_offset', Number(e.target.value))}
                    disabled={!isBool}
                    placeholder="0–7"
                  />
                </div>
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Endereço resultante: <span style={{ fontFamily: 'monospace', color: 'var(--text-secondary)' }}>
                  DB{form.db_number ?? 1}.DB{isBool ? 'X' : form.data_type === 'INT' ? 'W' : form.data_type === 'DINT' ? 'D' : form.data_type === 'REAL' ? 'D' : 'B'}{form.byte_offset ?? 0}{isBool ? `.${form.bit_offset ?? 0}` : ''}
                </span>
              </div>
            </div>
          )}

          {/* === MODBUS específico === */}
          {isModbus && (
            <div style={sectionStyle}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Endereçamento Modbus
              </div>
              <div>
                <label style={labelStyle}>Endereço do Registrador</label>
                <input style={inputStyle} value={form.address || ''} onChange={(e) => set('address', e.target.value)} placeholder="40001 (Holding) / 10001 (Input) / 00001 (Coil)" />
              </div>
            </div>
          )}

          {/* === MQTT específico === */}
          {isMqtt && (
            <div style={sectionStyle}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Endereçamento MQTT
              </div>
              <div>
                <label style={labelStyle}>Tópico</label>
                <input style={inputStyle} value={form.address || ''} onChange={(e) => set('address', e.target.value)} placeholder="sensors/line1/pressure" />
              </div>
            </div>
          )}

          {/* Alarmes */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Alarme Alto</label>
              <input style={inputStyle} type="number" value={form.alarm_high ?? ''} onChange={(e) => set('alarm_high', e.target.value ? Number(e.target.value) : undefined)} placeholder="—" />
            </div>
            <div>
              <label style={labelStyle}>Alarme Baixo</label>
              <input style={inputStyle} type="number" value={form.alarm_low ?? ''} onChange={(e) => set('alarm_low', e.target.value ? Number(e.target.value) : undefined)} placeholder="—" />
            </div>
            <div>
              <label style={labelStyle}>Scan Rate (ms)</label>
              <input style={inputStyle} type="number" min={100} step={100} value={form.scan_rate_ms ?? 500} onChange={(e) => set('scan_rate_ms', Number(e.target.value))} />
            </div>
          </div>

          {/* Descrição + Somente leitura */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '12px', alignItems: 'end' }}>
            <div>
              <label style={labelStyle}>Descrição</label>
              <input style={inputStyle} value={form.description || ''} onChange={(e) => set('description', e.target.value)} placeholder="Descrição opcional" />
            </div>
            <div style={{ paddingBottom: '8px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '12px', color: 'var(--text-secondary)' }}>
                <input type="checkbox" checked={form.read_only ?? true} onChange={(e) => set('read_only', e.target.checked)} style={{ accentColor: 'var(--accent-primary)' }} />
                Somente leitura
              </label>
            </div>
          </div>
        </div>

        <div style={{ padding: '14px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" loading={saving} onClick={handleSave}>{tag ? 'Salvar Alterações' : 'Adicionar Tag'}</Button>
        </div>
      </div>
    </div>
  )
}

export function Tags() {
  const { tags: storeTags, setTags } = useDataStore()
  const { user } = useAuthStore()
  const [searchParams] = useSearchParams()

  const [devices, setDevices] = useState<Device[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDevice, setSelectedDevice] = useState<string | 'all'>(() => searchParams.get('device_id') || 'all')
  const [writeModal, setWriteModal] = useState<Tag | null>(null)
  const [tagModal, setTagModal] = useState<Tag | 'add' | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<Tag | null>(null)

  useEffect(() => {
    const deviceId = searchParams.get('device_id')
    setSelectedDevice(deviceId || 'all')
  }, [searchParams])

  const canWrite = user?.role === 'ADMIN' || user?.role === 'OPERATOR'

  const fetchAll = useCallback(async () => {
    setLoading(true)
    try {
      const [tagsData, devicesData] = await Promise.all([getTags(), getDevices()])
      setTags(tagsData)
      setDevices(devicesData)
    } catch {
      // Demo data
      const demoDevices: Device[] = [
        { id: 'clp_1', name: 'CLP 1 - Siemens S7-1500', protocol: 'S7', ip: '192.168.0.10', port: 102, status: 'CONNECTED', tag_count: 4 },
        { id: 'sensor_network', name: 'Sensor Network', protocol: 'MODBUS', ip: '192.168.0.20', port: 502, status: 'CONNECTED', tag_count: 3 },
      ]
      const demoTags: Tag[] = [
        { id: 'clp_1.pressao_caldeira', device_id: 'clp_1', device_name: 'CLP 1', tag_name: 'pressao_caldeira', address: 'DB1.DBD0', data_type: 'REAL', value: 6.24, quality: 'GOOD', timestamp: new Date().toISOString(), unit: 'bar', description: 'Pressão Caldeira', alarm_high: 9, alarm_low: 1 },
        { id: 'clp_1.nivel_tanque', device_id: 'clp_1', device_name: 'CLP 1', tag_name: 'nivel_tanque', address: 'DB1.DBD4', data_type: 'REAL', value: 67.5, quality: 'GOOD', timestamp: new Date().toISOString(), unit: '%', description: 'Nível Tanque', alarm_high: 95, alarm_low: 10 },
        { id: 'clp_1.bomba_status', device_id: 'clp_1', device_name: 'CLP 1', tag_name: 'bomba_status', address: 'DB1.DBX8.0', data_type: 'BOOL', value: true, quality: 'GOOD', timestamp: new Date().toISOString(), unit: '', description: 'Bomba Ligada' },
        { id: 'clp_1.temperatura_1', device_id: 'clp_1', device_name: 'CLP 1', tag_name: 'temperatura_1', address: 'DB2.DBD0', data_type: 'REAL', value: 85.3, quality: 'GOOD', timestamp: new Date().toISOString(), unit: '°C', description: 'Temperatura 1', alarm_high: 120, alarm_low: 10 },
        { id: 'sensor_network.nivel_caixa', device_id: 'sensor_network', device_name: 'Sensor Network', tag_name: 'nivel_caixa', address: '40001', data_type: 'INT', value: 452, quality: 'GOOD', timestamp: new Date().toISOString(), unit: 'mm', description: "Nível caixa d'água" },
        { id: 'sensor_network.corrente_motor', device_id: 'sensor_network', device_name: 'Sensor Network', tag_name: 'corrente_motor', address: '40003', data_type: 'INT', value: null, quality: 'BAD', timestamp: new Date().toISOString(), unit: 'A', description: 'Corrente Motor' },
        { id: 'sensor_network.tensao_linha', device_id: 'sensor_network', device_name: 'Sensor Network', tag_name: 'tensao_linha', address: '40005', data_type: 'INT', value: 234, quality: 'UNCERTAIN', timestamp: new Date().toISOString(), unit: 'V', description: 'Tensão Linha' },
      ]
      setDevices(demoDevices)
      setTags(demoTags)
    } finally {
      setLoading(false)
    }
  }, [setTags])

  useEffect(() => { fetchAll() }, [fetchAll])

  const filteredTags = selectedDevice === 'all'
    ? storeTags
    : storeTags.filter((t) => t.device_id === selectedDevice)

  const handleWrite = async (tagId: string, value: number | string | boolean) => {
    await writeTag(tagId, value)
    setTags(storeTags.map((t) => t.id === tagId ? { ...t, value } : t))
  }

  const handleSaveTag = async (data: TagCreateData) => {
    if (tagModal === 'add') {
      const tag = await addTag(data)
      setTags([...storeTags, tag])
    } else if (typeof tagModal === 'object' && tagModal) {
      const tag = await updateTag(tagModal.id, data)
      setTags(storeTags.map((t) => t.id === tag.id ? tag : t))
    }
  }

  const handleDeleteTag = async (tag: Tag) => {
    await deleteTag(tag.id)
    setTags(storeTags.filter((t) => t.id !== tag.id))
    setDeleteConfirm(null)
  }

  const selectStyle: React.CSSProperties = {
    padding: '6px 12px',
    background: 'var(--bg-surface)',
    border: '1px solid var(--border-light)',
    borderRadius: '6px',
    color: 'var(--text-primary)',
    fontSize: '13px',
    cursor: 'pointer',
    fontFamily: 'inherit',
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>Tags</h1>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
            {filteredTags.length} tag(s) — atualização em tempo real
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <select style={selectStyle} value={selectedDevice} onChange={(e) => setSelectedDevice(e.target.value)}>
            <option value="all">Todos os dispositivos</option>
            {devices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <Button variant="ghost" size="sm" icon={<RefreshCw size={14} />} onClick={fetchAll} loading={loading}>
            Atualizar
          </Button>
          {canWrite && (
            <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setTagModal('add')}>
              Adicionar Tag
            </Button>
          )}
        </div>
      </div>

      <Card>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <div style={{ display: 'inline-block', width: '24px', height: '24px', border: '2px solid var(--accent-primary)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            <div style={{ marginTop: '8px', fontSize: '13px' }}>Carregando tags...</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ background: 'var(--bg-surface-2)' }}>
                  {['Tag Name', 'Dispositivo', 'Endereço', 'Tipo', 'Valor', 'Qualidade', 'Unidade', 'Alarme H/L', 'Timestamp', 'Ações'].map((h) => (
                    <th key={h} style={{ padding: '10px 10px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredTags.map((tag, idx) => (
                  <tr
                    key={tag.id}
                    style={{ background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)', borderBottom: '1px solid rgba(45,55,72,0.5)' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.04)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)')}
                  >
                    <td style={{ padding: '8px 10px', fontFamily: 'monospace', color: 'var(--accent-secondary)', fontWeight: 600 }}>{tag.tag_name}</td>
                    <td style={{ padding: '8px 10px', color: 'var(--text-secondary)' }}>{tag.device_name || `Dev ${tag.device_id}`}</td>
                    <td style={{ padding: '8px 10px', fontFamily: 'monospace', color: 'var(--text-muted)' }}>{tag.address || '--'}</td>
                    <td style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>{tag.data_type || '--'}</td>
                    <td style={{ padding: '8px 10px', fontFamily: 'monospace', fontWeight: 600, color: 'var(--text-primary)', minWidth: '80px' }}>
                      {formatValue(tag.value)}
                    </td>
                    <td style={{ padding: '8px 10px' }}>
                      <Badge variant={qualityVariant(tag.quality)}>{tag.quality}</Badge>
                    </td>
                    <td style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>{tag.unit || '--'}</td>
                    <td style={{ padding: '8px 10px', color: 'var(--text-muted)', fontFamily: 'monospace', fontSize: '11px' }}>
                      {tag.alarm_high !== undefined ? `↑${tag.alarm_high}` : '--'}{' '}
                      {tag.alarm_low !== undefined ? `↓${tag.alarm_low}` : ''}
                    </td>
                    <td style={{ padding: '8px 10px', color: 'var(--text-muted)', fontSize: '11px', whiteSpace: 'nowrap' }}>
                      {(() => { try { return format(new Date(tag.timestamp), 'HH:mm:ss.SSS') } catch { return tag.timestamp } })()}
                    </td>
                    <td style={{ padding: '8px 10px' }}>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        {canWrite && (
                          <Button size="sm" variant="primary" icon={<PenLine size={11} />} onClick={() => setWriteModal(tag)} style={{ padding: '2px 8px', height: '24px', fontSize: '11px' }}>
                            Write
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" icon={<Edit2 size={11} />} onClick={() => setTagModal(tag)} style={{ padding: '2px 6px', height: '24px' }} />
                        <Button size="sm" variant="danger" icon={<Trash2 size={11} />} onClick={() => setDeleteConfirm(tag)} style={{ padding: '2px 6px', height: '24px' }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredTags.length === 0 && (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                Nenhuma tag encontrada.
              </div>
            )}
          </div>
        )}
      </Card>

      {writeModal && (
        <WriteValueModal
          tag={writeModal}
          onClose={() => setWriteModal(null)}
          onWrite={(v) => handleWrite(writeModal.id, v)}
        />
      )}

      {tagModal !== null && (
        <TagModal
          tag={tagModal === 'add' ? null : tagModal}
          devices={devices}
          onClose={() => setTagModal(null)}
          onSave={handleSaveTag}
        />
      )}

      {deleteConfirm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '12px', padding: '24px', width: '360px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '12px' }}>Confirmar Exclusão</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
              Excluir tag <strong style={{ color: 'var(--text-primary)', fontFamily: 'monospace' }}>{deleteConfirm.tag_name}</strong>?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <Button variant="ghost" onClick={() => setDeleteConfirm(null)}>Cancelar</Button>
              <Button variant="danger" onClick={() => handleDeleteTag(deleteConfirm)}>Excluir</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
