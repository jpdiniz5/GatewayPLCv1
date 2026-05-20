import React, { useState, useEffect, useCallback } from 'react'
import { Bell, AlertTriangle, Download, Filter, RefreshCw } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { getAlarms, acknowledgeAlarm } from '../api/alarms'
import type { Alarm, AlarmsFilter } from '../api/alarms'
import { useAuthStore } from '../store/authStore'
import { format } from 'date-fns'

function severityVariant(s: string): 'danger' | 'warning' | 'info' | 'default' {
  if (s === 'EMERGENCY' || s === 'CRITICAL') return 'danger'
  if (s === 'WARNING') return 'warning'
  return 'default'
}

function stateVariant(s: string): 'danger' | 'warning' | 'success' | 'default' {
  if (s === 'ACTIVE') return 'danger'
  if (s === 'ACKNOWLEDGED') return 'warning'
  if (s === 'CLEARED') return 'success'
  return 'default'
}

const DEMO_ALARMS: Alarm[] = [
  { id: 1, tag_id: 1, tag_name: 'DB1.DBD0', device_name: 'CLP 1', message: 'Pressão caldeira acima do limite máximo', severity: 'CRITICAL', state: 'ACTIVE', trigger_value: 9.8, triggered_at: new Date(Date.now() - 600000).toISOString() },
  { id: 2, tag_id: 4, tag_name: 'DB2.DBD0', device_name: 'CLP 1', message: 'Temperatura acima do limite de alarme', severity: 'WARNING', state: 'ACTIVE', trigger_value: 125.3, triggered_at: new Date(Date.now() - 1200000).toISOString() },
  { id: 3, tag_id: 6, tag_name: 'HR2', device_name: 'Sensor Network', message: 'Leitura inválida: qualidade BAD', severity: 'WARNING', state: 'ACKNOWLEDGED', trigger_value: 0, triggered_at: new Date(Date.now() - 3600000).toISOString(), acknowledged_at: new Date(Date.now() - 3000000).toISOString(), acknowledged_by: 'admin' },
  { id: 4, tag_id: 2, tag_name: 'DB1.DBD4', device_name: 'CLP 1', message: 'Nível do tanque abaixo do mínimo', severity: 'EMERGENCY', state: 'ACTIVE', trigger_value: 5.2, triggered_at: new Date(Date.now() - 300000).toISOString() },
  { id: 5, tag_id: 5, tag_name: 'HR0', device_name: 'Sensor Network', message: 'Nível caixa d\'água alto', severity: 'WARNING', state: 'CLEARED', trigger_value: 490, triggered_at: new Date(Date.now() - 7200000).toISOString(), acknowledged_at: new Date(Date.now() - 7000000).toISOString() },
]

export function AlarmsLogs() {
  const { user } = useAuthStore()
  const canAcknowledge = user?.role === 'ADMIN' || user?.role === 'OPERATOR'

  const [alarms, setAlarms] = useState<Alarm[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'active' | 'all'>('active')
  const [severityFilter, setSeverityFilter] = useState('all')
  const [acknowledging, setAcknowledging] = useState<number | null>(null)

  const fetchAlarms = useCallback(async () => {
    setLoading(true)
    try {
      const filters: AlarmsFilter = {}
      if (activeTab === 'active') filters.state = 'ACTIVE'
      if (severityFilter !== 'all') filters.severity = severityFilter.toUpperCase()
      const data = await getAlarms(filters)
      setAlarms(data)
    } catch {
      setAlarms(DEMO_ALARMS)
    } finally {
      setLoading(false)
    }
  }, [activeTab, severityFilter])

  useEffect(() => { fetchAlarms() }, [fetchAlarms])

  // Auto-refresh
  useEffect(() => {
    const timer = setInterval(fetchAlarms, 10000)
    return () => clearInterval(timer)
  }, [fetchAlarms])

  const handleAcknowledge = async (id: number) => {
    setAcknowledging(id)
    try {
      await acknowledgeAlarm(id)
      setAlarms((prev) =>
        prev.map((a) =>
          a.id === id
            ? { ...a, state: 'ACKNOWLEDGED' as const, acknowledged_at: new Date().toISOString() }
            : a
        )
      )
    } catch {
      // silently fail in demo
      setAlarms((prev) =>
        prev.map((a) =>
          a.id === id
            ? { ...a, state: 'ACKNOWLEDGED' as const, acknowledged_at: new Date().toISOString() }
            : a
        )
      )
    } finally {
      setAcknowledging(null)
    }
  }

  const filteredAlarms = alarms.filter((a) => {
    if (activeTab === 'active' && a.state !== 'ACTIVE') return false
    if (severityFilter !== 'all' && a.severity !== severityFilter.toUpperCase()) return false
    return true
  })

  const activeCount = alarms.filter((a) => a.state === 'ACTIVE').length
  const criticalCount = alarms.filter((a) => a.state === 'ACTIVE' && (a.severity === 'CRITICAL' || a.severity === 'EMERGENCY')).length
  const warningCount = alarms.filter((a) => a.state === 'ACTIVE' && a.severity === 'WARNING').length

  const exportCSV = () => {
    const headers = ['ID', 'Timestamp', 'Dispositivo', 'Tag', 'Severidade', 'Mensagem', 'Estado', 'Valor', 'Reconhecido em']
    const rows = filteredAlarms.map((a) => [
      a.id,
      a.triggered_at,
      a.device_name,
      a.tag_name,
      a.severity,
      `"${a.message}"`,
      a.state,
      a.trigger_value,
      a.acknowledged_at || '',
    ])
    const csv = [headers, ...rows].map((r) => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `alarms_${Date.now()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const selectStyle: React.CSSProperties = {
    padding: '6px 10px',
    background: 'var(--bg-surface)',
    border: '1px solid var(--border-light)',
    borderRadius: '6px',
    color: 'var(--text-primary)',
    fontSize: '12px',
    cursor: 'pointer',
    fontFamily: 'inherit',
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Bell size={20} color="var(--accent-secondary)" />
            Alarmes & Logs
          </h1>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Monitoramento de eventos e condições de alarme
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Button variant="ghost" size="sm" icon={<RefreshCw size={14} />} onClick={fetchAlarms} loading={loading}>
            Atualizar
          </Button>
          <Button variant="secondary" size="sm" icon={<Download size={14} />} onClick={exportCSV}>
            Exportar CSV
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: '12px' }}>
        {[
          { label: 'Total Ativos', count: activeCount, color: '#ef4444', icon: <Bell size={18} /> },
          { label: 'Críticos/Emergência', count: criticalCount, color: '#ef4444', icon: <AlertTriangle size={18} /> },
          { label: 'Atenção', count: warningCount, color: '#f59e0b', icon: <AlertTriangle size={18} /> },
          { label: 'Total (todos)', count: alarms.length, color: 'var(--text-muted)', icon: <Filter size={18} /> },
        ].map(({ label, count, color, icon }) => (
          <div
            key={label}
            style={{
              flex: 1,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <div style={{ color, opacity: 0.8 }}>{icon}</div>
            <div>
              <div style={{ fontSize: '22px', fontWeight: 700, color: count > 0 ? color : 'var(--text-primary)' }}>
                {count}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {label}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Tab + filters */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {/* Tabs */}
        <div style={{ display: 'flex', gap: '0', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' }}>
          {[
            { key: 'active', label: 'Alarmes Ativos' },
            { key: 'all', label: 'Todos os Alarmes' },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key as 'active' | 'all')}
              style={{
                padding: '8px 20px',
                border: 'none',
                background: activeTab === key ? 'var(--accent-primary)' : 'transparent',
                color: activeTab === key ? 'white' : 'var(--text-secondary)',
                fontSize: '13px',
                fontWeight: activeTab === key ? 600 : 400,
                cursor: 'pointer',
                fontFamily: 'inherit',
                transition: 'all 150ms',
              }}
            >
              {label}
              {key === 'active' && activeCount > 0 && (
                <span style={{ marginLeft: '6px', background: '#ef4444', color: 'white', padding: '1px 6px', borderRadius: '999px', fontSize: '10px' }}>
                  {activeCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <Filter size={14} color="var(--text-muted)" />
          <select style={selectStyle} value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)}>
            <option value="all">Todas as severidades</option>
            <option value="warning">Atenção</option>
            <option value="critical">Crítico</option>
            <option value="emergency">Emergência</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <Card>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <div style={{ display: 'inline-block', width: '24px', height: '24px', border: '2px solid var(--accent-primary)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            <div style={{ marginTop: '8px', fontSize: '13px' }}>Carregando alarmes...</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ background: 'var(--bg-surface-2)' }}>
                  {['Timestamp', 'Dispositivo', 'Tag', 'Severidade', 'Mensagem', 'Valor', 'Estado', ...(canAcknowledge ? ['Ações'] : [])].map((h) => (
                    <th key={h} style={{ padding: '10px 10px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredAlarms.map((alarm, idx) => (
                  <tr
                    key={alarm.id}
                    style={{
                      background:
                        alarm.state === 'ACTIVE' && alarm.severity === 'EMERGENCY'
                          ? 'rgba(239,68,68,0.05)'
                          : alarm.state === 'ACTIVE' && alarm.severity === 'CRITICAL'
                          ? 'rgba(239,68,68,0.03)'
                          : idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)',
                      borderBottom: '1px solid rgba(45,55,72,0.5)',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.04)')}
                    onMouseLeave={(e) => {
                      if (alarm.state === 'ACTIVE' && alarm.severity === 'EMERGENCY') {
                        e.currentTarget.style.background = 'rgba(239,68,68,0.05)'
                      } else {
                        e.currentTarget.style.background = idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)'
                      }
                    }}
                  >
                    <td style={{ padding: '10px 10px', color: 'var(--text-muted)', whiteSpace: 'nowrap', fontSize: '11px' }}>
                      {(() => { try { return format(new Date(alarm.triggered_at), 'dd/MM/yyyy HH:mm:ss') } catch { return alarm.triggered_at } })()}
                    </td>
                    <td style={{ padding: '10px 10px', color: 'var(--text-secondary)' }}>{alarm.device_name}</td>
                    <td style={{ padding: '10px 10px', fontFamily: 'monospace', color: 'var(--accent-secondary)' }}>{alarm.tag_name}</td>
                    <td style={{ padding: '10px 10px' }}>
                      <Badge variant={severityVariant(alarm.severity)}>{alarm.severity}</Badge>
                    </td>
                    <td style={{ padding: '10px 10px', color: 'var(--text-secondary)', maxWidth: '250px' }}>
                      <span title={alarm.message} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {alarm.message}
                      </span>
                    </td>
                    <td style={{ padding: '10px 10px', fontFamily: 'monospace', color: 'var(--warning)' }}>
                      {String(alarm.trigger_value)}
                    </td>
                    <td style={{ padding: '10px 10px' }}>
                      <Badge variant={stateVariant(alarm.state)}>{alarm.state}</Badge>
                    </td>
                    {canAcknowledge && (
                      <td style={{ padding: '10px 10px' }}>
                        {alarm.state === 'ACTIVE' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={acknowledging === alarm.id}
                            onClick={() => handleAcknowledge(alarm.id)}
                            style={{ fontSize: '11px', padding: '3px 10px', height: '24px' }}
                          >
                            Reconhecer
                          </Button>
                        )}
                        {alarm.acknowledged_at && (
                          <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                            {(() => { try { return format(new Date(alarm.acknowledged_at), 'HH:mm') } catch { return '' } })()}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredAlarms.length === 0 && (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--success)', fontSize: '14px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                <Bell size={32} color="var(--success)" />
                Nenhum alarme {activeTab === 'active' ? 'ativo' : 'registrado'}
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}
