import React, { useEffect, useState, useRef } from 'react'
import { Server, Tag, Bell, AlertTriangle, Activity } from 'lucide-react'
import { GaugeWidget } from '../components/widgets/GaugeWidget'
import { TrendChart } from '../components/widgets/TrendChart'
import { AlarmTable } from '../components/widgets/AlarmTable'
import { DeviceStatusCard } from '../components/widgets/DeviceStatusCard'
import { Card } from '../components/ui/Card'
import { getDashboardSummary, getSystemInfo } from '../api/dashboard'
import type { DashboardSummary, SystemInfo } from '../api/dashboard'
import { useDataStore } from '../store/dataStore'
import { useAlarms } from '../hooks/useAlarms'
import { format } from 'date-fns'

// ---- Stat Card Component ----
interface StatCardProps {
  icon: React.ReactNode
  label: string
  value: number | string
  subLabel?: string
  color?: string
  alert?: boolean
}

function StatCard({ icon, label, value, subLabel, color = 'var(--accent-secondary)', alert }: StatCardProps) {
  return (
    <div
      style={{
        background: 'var(--bg-surface)',
        border: `1px solid ${alert ? 'rgba(239,68,68,0.4)' : 'var(--border)'}`,
        borderRadius: '8px',
        padding: '16px',
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        flex: 1,
      }}
    >
      <div
        style={{
          width: '44px',
          height: '44px',
          borderRadius: '10px',
          background: alert ? 'rgba(239,68,68,0.1)' : `${color}15`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          color: alert ? '#ef4444' : color,
        }}
      >
        {icon}
      </div>
      <div>
        <div
          style={{
            fontSize: '24px',
            fontWeight: 700,
            color: alert && Number(value) > 0 ? '#ef4444' : 'var(--text-primary)',
            lineHeight: 1.1,
          }}
        >
          {value}
        </div>
        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
          {label}
        </div>
        {subLabel && (
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '1px' }}>
            {subLabel}
          </div>
        )}
      </div>
    </div>
  )
}

// ---- System Info Panel ----
interface SystemInfoPanelProps {
  info: SystemInfo | null
}

function SystemInfoPanel({ info }: SystemInfoPanelProps) {
  if (!info) {
    return (
      <div style={{ color: 'var(--text-muted)', fontSize: '12px', padding: '8px 0' }}>
        Carregando informações do sistema...
      </div>
    )
  }

  const rows: [string, string][] = [
    ['Versão', info.version],
    ['Uptime', info.uptime],
    ['Banco de Dados', info.db_status],
    ['Host DB', info.db_host],
    ['Aquisição', info.acquisition_status],
    ['WS Clientes', String(info.websocket_clients)],
    ['Plataforma', info.platform],
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {rows.map(([key, val]) => (
        <div
          key={key}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '5px 0',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{key}</span>
          <span
            style={{
              fontSize: '12px',
              color:
                val === 'CONNECTED' || val === 'RUNNING'
                  ? '#10b981'
                  : val === 'ERROR' || val === 'STOPPED'
                  ? '#ef4444'
                  : 'var(--text-primary)',
              fontWeight: 500,
              fontFamily: 'monospace',
            }}
          >
            {val}
          </span>
        </div>
      ))}
    </div>
  )
}

// ---- Trend data buffer ----
interface DataPoint {
  timestamp: string
  value: number
}

const MAX_POINTS = 60

// ---- Dashboard Page ----
export function Dashboard() {
  const { tags, devices, alarms } = useDataStore()
  const { acknowledge } = useAlarms(undefined, true)

  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [sysInfo, setSysInfo] = useState<SystemInfo | null>(null)

  // Trend data history (kept locally in component)
  const trendData = useRef<Record<string, DataPoint[]>>({
    flowRate1: [],
    flowRate2: [],
    temperature1: [],
    temperature2: [],
  })
  const [trendTick, setTrendTick] = useState(0)

  // Fetch dashboard summary every 5s
  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const data = await getDashboardSummary()
        setSummary(data)
      } catch {
        // silently fail — backend may not be running
      }
    }

    fetchSummary()
    const interval = setInterval(fetchSummary, 5000)
    return () => clearInterval(interval)
  }, [])

  // Fetch system info every 30s
  useEffect(() => {
    const fetchInfo = async () => {
      try {
        const data = await getSystemInfo()
        setSysInfo(data)
      } catch {
        // silently fail
      }
    }

    fetchInfo()
    const interval = setInterval(fetchInfo, 30000)
    return () => clearInterval(interval)
  }, [])

  // Simulate trend data updates (use real tags when available)
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date().toISOString()
      const tagMap: Record<string, string[]> = {
        flowRate1: ['flow_rate_1', 'FlowRate1', 'flow1'],
        flowRate2: ['flow_rate_2', 'FlowRate2', 'flow2'],
        temperature1: ['temperature_1', 'Temperature1', 'temp1'],
        temperature2: ['temperature_2', 'Temperature2', 'temp2'],
      }

      Object.entries(tagMap).forEach(([key, names]) => {
        const matchTag = tags.find((t) =>
          names.some((n) => t.tag_name.toLowerCase().includes(n.toLowerCase()))
        )
        const value = matchTag
          ? Number(matchTag.value) || 0
          : getSimulatedValue(key)

        const arr = trendData.current[key] || []
        arr.push({ timestamp: now, value })
        if (arr.length > MAX_POINTS) arr.shift()
        trendData.current[key] = arr
      })

      setTrendTick((t) => t + 1)
    }, 1500)

    return () => clearInterval(timer)
  }, [tags])

  function getSimulatedValue(key: string): number {
    const base: Record<string, number> = {
      flowRate1: 12,
      flowRate2: 8,
      temperature1: 85,
      temperature2: 72,
    }
    const b = base[key] ?? 50
    return b + (Math.random() - 0.5) * (b * 0.1)
  }

  // Gauge values — try to get from real tags, fallback to summary, then simulate
  function getGaugeValue(names: string[], fallback: number): number {
    const tag = tags.find((t) =>
      names.some((n) => t.tag_name.toLowerCase().includes(n.toLowerCase()))
    )
    if (tag && tag.value !== null) return Number(tag.value)

    // Try summary tag_values
    if (summary?.tag_values) {
      const tv = summary.tag_values.find((tv) =>
        names.some((n) => tv.tag_name.toLowerCase().includes(n.toLowerCase()))
      )
      if (tv && tv.value !== null) return Number(tv.value)
    }

    return fallback
  }

  const pressaoCaldeira1 = getGaugeValue(['pressao_caldeira', 'pressure1', 'caldeira1'], 6.2)
  const nivelTanque2 = getGaugeValue(['nivel_tanque2', 'level2', 'tank2'], 67)
  const pressao2 = getGaugeValue(['pressao2', 'pressure2'], 4.8)
  const nivelTanque1 = getGaugeValue(['nivel_tanque1', 'level1', 'tank1'], 45)

  const onlineDevices = summary?.online_devices ?? devices.filter((d) => d.status === 'CONNECTED').length
  const totalDevices = summary?.total_devices ?? devices.length
  const totalTags = summary?.total_tags ?? tags.length
  const activeAlarms = summary?.active_alarms ?? alarms.filter((a) => a.state === 'ACTIVE').length
  const criticalAlarms = summary?.critical_alarms ?? alarms.filter(
    (a) => a.state === 'ACTIVE' && (a.severity === 'CRITICAL' || a.severity === 'EMERGENCY')
  ).length

  const recentAlarms = [...alarms].sort(
    (a, b) => new Date(b.triggered_at).getTime() - new Date(a.triggered_at).getTime()
  ).slice(0, 5)

  const displayDevices = devices.length > 0 ? devices : [
    { id: 'clp_1', name: 'CLP 1 - Siemens S7', protocol: 'S7' as const, ip: '192.168.0.10', port: 102, status: 'CONNECTED' as const, tag_count: 24 },
    { id: 'sensor_network', name: 'Sensor Network', protocol: 'MODBUS' as const, ip: '192.168.0.20', port: 502, status: 'CONNECTED' as const, tag_count: 16 },
    { id: 'mqtt_broker', name: 'IoT Broker', protocol: 'MQTT' as const, ip: '192.168.0.30', port: 1883, status: 'DISCONNECTED' as const, tag_count: 8 },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Page header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Dashboard
          </h1>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
            {format(new Date(), "EEEE, dd 'de' MMMM 'de' yyyy HH:mm:ss")}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--success)' }}>
          <Activity size={14} />
          Aquisição em tempo real
        </div>
      </div>

      {/* Row 1: Stat Cards */}
      <div style={{ display: 'flex', gap: '12px' }}>
        <StatCard
          icon={<Server size={22} />}
          label="Dispositivos Online"
          value={`${onlineDevices}/${totalDevices}`}
          subLabel={onlineDevices === totalDevices ? 'Todos conectados' : 'Verificar conexões'}
          color="var(--success)"
          alert={onlineDevices < totalDevices}
        />
        <StatCard
          icon={<Tag size={22} />}
          label="Tags Ativos"
          value={totalTags}
          subLabel="Em aquisição"
          color="var(--accent-secondary)"
        />
        <StatCard
          icon={<Bell size={22} />}
          label="Alarmes Ativos"
          value={activeAlarms}
          subLabel={activeAlarms === 0 ? 'Nenhum alarme' : 'Requer atenção'}
          alert={activeAlarms > 0}
        />
        <StatCard
          icon={<AlertTriangle size={22} />}
          label="Alarmes Críticos"
          value={criticalAlarms}
          subLabel={criticalAlarms === 0 ? 'Sem criticidade' : 'AÇÃO IMEDIATA'}
          alert={criticalAlarms > 0}
        />
      </div>

      {/* Row 2: Gauge Widgets */}
      <div>
        <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '8px' }}>
          Medições em Tempo Real
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
          <GaugeWidget title="Pressão Caldeira 1" value={pressaoCaldeira1} min={0} max={10} unit="bar" />
          <GaugeWidget title="Nível Tanque 2" value={nivelTanque2} min={0} max={100} unit="%" />
          <GaugeWidget title="Pressão 2" value={pressao2} min={0} max={10} unit="bar" />
          <GaugeWidget title="Nível Tanque 1" value={nivelTanque1} min={0} max={100} unit="%" />
        </div>
      </div>

      {/* Row 3: Trend Charts */}
      <div>
        <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '8px' }}>
          Tendências
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
          <TrendChart
            title="Flow Rate 1"
            data={trendData.current.flowRate1}
            color="#3b82f6"
            unit="m³/h"
          />
          <TrendChart
            title="Flow Rate 2"
            data={trendData.current.flowRate2}
            color="#06b6d4"
            unit="m³/h"
          />
          <TrendChart
            title="Temperature 1"
            data={trendData.current.temperature1}
            color="#f59e0b"
            unit="°C"
          />
          <TrendChart
            title="Temperature 2"
            data={trendData.current.temperature2}
            color="#ef4444"
            unit="°C"
          />
        </div>
      </div>

      {/* Row 4: Bottom panels */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr 1fr', gap: '12px' }}>
        {/* Device Status */}
        <Card title="Status dos Dispositivos">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {displayDevices.map((device) => (
              <DeviceStatusCard key={device.id} device={device} />
            ))}
          </div>
        </Card>

        {/* Recent Alarms */}
        <Card title="Alarmes Recentes">
          <AlarmTable
            alarms={recentAlarms}
            onAcknowledge={acknowledge}
            maxRows={5}
            showAcknowledge={true}
          />
        </Card>

        {/* System Info */}
        <Card title="Informações do Sistema">
          <SystemInfoPanel info={sysInfo} />
        </Card>
      </div>

      {/* SCADA Description Panel */}
      <Card title="Sobre o Sistema: PLC Gateway">
        <div
          style={{
            fontSize: '13px',
            color: 'var(--text-secondary)',
            lineHeight: 1.7,
          }}
        >
          <div style={{ marginBottom: '12px' }}>
            <span style={{ color: 'var(--text-muted)' }}>Desenvolvido por:</span>{' '}
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
              João Paulo Diniz Guedes dos Santos
            </span>
            <br />
            <span style={{ color: 'var(--text-muted)' }}>E-mail:</span>{' '}
            <a
              href="mailto:jpdiniz5@gmail.com"
              style={{ color: 'var(--accent-secondary)' }}
            >
              jpdiniz5@gmail.com
            </a>{' '}
            <span style={{ color: 'var(--text-muted)' }}>|</span>{' '}
            <span style={{ color: 'var(--text-muted)' }}>WhatsApp:</span>{' '}
            <span style={{ color: 'var(--text-primary)' }}>49 991208836</span>
          </div>

          <p style={{ margin: '0 0 10px' }}>
            O <strong style={{ color: 'var(--text-primary)' }}>PLC Gateway</strong> é uma
            plataforma de supervisão industrial (SCADA) moderna, desenvolvida para monitoramento e
            controle de processos industriais em tempo real. O sistema integra PLCs Siemens
            S7-1200/S7-1500 via protocolo Snap7, dispositivos Modbus TCP, brokers MQTT e outros
            protocolos industriais.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: '8px 24px',
              fontSize: '12px',
            }}
          >
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Arquitetura:</span>{' '}
              SPA React com backend Python/FastAPI e servidor de aquisição dedicado
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Banco de dados:</span>{' '}
              MySQL para configurações e histórico de dados
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Protocolos:</span>{' '}
              Siemens S7 (Snap7), Modbus TCP, MQTT, OPC UA, EtherNet/IP
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Funcionalidades:</span>{' '}
              Visualização em tempo real via WebSocket, gestão de alarmes, relatórios PDF, controle de acesso
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}
