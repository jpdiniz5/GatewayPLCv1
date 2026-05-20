import React from 'react'

const s = {
  container: { padding: '24px', maxWidth: '900px' } as React.CSSProperties,
  heading: { fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '24px' } as React.CSSProperties,
  card: {
    background: 'var(--bg-surface)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    padding: '24px',
    marginBottom: '20px',
  } as React.CSSProperties,
  cardTitle: {
    fontSize: '16px', fontWeight: 700, color: 'var(--accent-secondary)',
    marginBottom: '16px', paddingBottom: '8px', borderBottom: '1px solid var(--border)',
  } as React.CSSProperties,
  row: { display: 'flex', gap: '8px', marginBottom: '8px' } as React.CSSProperties,
  label: { color: 'var(--text-secondary)', minWidth: '140px', fontSize: '13px' } as React.CSSProperties,
  value: { color: 'var(--text-primary)', fontSize: '13px' } as React.CSSProperties,
  codeBlock: {
    background: 'var(--bg-primary)', border: '1px solid var(--border)', borderRadius: '6px',
    padding: '16px', fontFamily: 'monospace', fontSize: '12px', color: '#a5f3a5',
    overflowX: 'auto' as const, lineHeight: '1.6', whiteSpace: 'pre' as const,
  } as React.CSSProperties,
  grid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' } as React.CSSProperties,
  techItem: { background: 'var(--bg-surface-2)', border: '1px solid var(--border)', borderRadius: '6px', padding: '12px' } as React.CSSProperties,
  techLabel: { color: 'var(--text-secondary)', fontSize: '11px', textTransform: 'uppercase' as const, letterSpacing: '0.05em', marginBottom: '4px' } as React.CSSProperties,
  techValue: { color: 'var(--text-primary)', fontSize: '13px', fontWeight: 500 } as React.CSSProperties,
}

const badge = (color: string): React.CSSProperties => ({
  display: 'inline-block', padding: '2px 8px', borderRadius: '4px', fontSize: '11px',
  fontWeight: 600, background: color + '20', color, border: `1px solid ${color}40`,
  marginRight: '6px', marginBottom: '4px',
})

const archDiagram = `
  ┌─────────────┐         ┌─────────────────────┐        ┌──────────────────┐
  │ Browser/HMI │◄──WS───►│   FastAPI Backend   │◄─S7───►│  S7-1500 PLC     │
  │  React SPA  │         │   Python 3.12       │◄─MB───►│  Modbus Device   │
  └─────────────┘         │   Uvicorn ASGI      │◄─MQTT─►│  IoT Sensors     │
                          └──────────┬──────────┘        └──────────────────┘
                                     │
                          ┌──────────▼──────────┐
                          │      MySQL 8.0      │
                          │   Config + History  │
                          └─────────────────────┘`

export default function About() {
  return (
    <div style={s.container}>
      <h1 style={s.heading}>Sobre o Sistema</h1>

      <div style={s.card}>
        <div style={s.cardTitle}>PLC Gateway v1.0.0 — Sistema de Supervisão Industrial (SCADA)</div>
        <div style={s.row}><span style={s.label}>Desenvolvido por:</span><span style={{ ...s.value, fontWeight: 600 }}>João Paulo Diniz Guedes dos Santos</span></div>
        <div style={s.row}><span style={s.label}>E-mail:</span><a href="mailto:jpdiniz5@gmail.com" style={{ ...s.value, color: 'var(--accent-secondary)' }}>jpdiniz5@gmail.com</a></div>
        <div style={s.row}><span style={s.label}>WhatsApp:</span><span style={s.value}>49 991208836</span></div>
        <div style={{ marginTop: '20px', padding: '16px', background: 'var(--bg-primary)', borderRadius: '6px', lineHeight: '1.8', fontSize: '13px', color: 'var(--text-secondary)' }}>
          O PLC Gateway é uma plataforma de supervisão industrial (SCADA) moderna, desenvolvida para
          monitoramento e controle de processos industriais em tempo real. O sistema integra PLCs
          Siemens S7-1200/S7-1500 via protocolo Snap7, dispositivos Modbus TCP, brokers MQTT e outros
          protocolos industriais.<br /><br />
          Arquitetura: SPA React com backend Python/FastAPI e servidor de aquisição de dados dedicado.
          Banco de dados: MySQL para configurações e histórico de dados.
          Protocolos suportados: Siemens S7 (Snap7), Modbus TCP, MQTT, OPC UA, EtherNet/IP.
        </div>
      </div>

      <div style={s.card}>
        <div style={s.cardTitle}>Stack Tecnológico</div>
        <div style={s.grid}>
          {[
            ['Frontend', 'React 18 + TypeScript + Vite', 'Recharts · Zustand · React Router'],
            ['Backend', 'Python 3.12 + FastAPI', 'SQLAlchemy · Uvicorn · Pydantic'],
            ['Comunicação PLC', 'python-snap7 3.0', 'S7-1200/S7-1500 · TIA Portal V13+'],
            ['Banco de Dados', 'MySQL 8.0', 'Config · Histórico · Alarmes'],
            ['Tempo Real', 'WebSocket nativo', 'Broadcast de tags · Alarmes'],
            ['Autenticação', 'JWT (python-jose)', 'ADMIN · OPERATOR · VIEWER'],
          ].map(([label, value, sub]) => (
            <div key={label} style={s.techItem}>
              <div style={s.techLabel}>{label}</div>
              <div style={s.techValue}>{value}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{sub}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={s.card}>
        <div style={s.cardTitle}>Protocolos Industriais Suportados</div>
        <div style={{ marginBottom: '16px' }}>
          {[['#2563eb', 'Siemens S7 (Snap7)'], ['#10b981', 'Modbus TCP'], ['#8b5cf6', 'MQTT'], ['#f59e0b', 'OPC UA'], ['#ef4444', 'EtherNet/IP']].map(([color, label]) => (
            <span key={label} style={badge(color)}>{label}</span>
          ))}
        </div>
        <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.8' }}>
          <strong style={{ color: 'var(--text-primary)' }}>Compatibilidade Siemens:</strong>{' '}
          S7-1200, S7-1500 · TIA Portal V13+ · Acesso PUT/GET habilitado<br />
          <strong style={{ color: 'var(--text-primary)' }}>Tipos de dados:</strong>{' '}
          BOOL · BYTE · WORD · DWORD · INT · DINT · REAL · STRING
        </div>
      </div>

      <div style={s.card}>
        <div style={s.cardTitle}>Diagrama de Arquitetura</div>
        <div style={s.codeBlock}>{archDiagram}</div>
      </div>

      <div style={s.card}>
        <div style={s.cardTitle}>Funcionalidades</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: '13px', color: 'var(--text-secondary)' }}>
          {[
            'Dashboard em tempo real com gauges e gráficos',
            'Gestão de dispositivos multi-protocolo',
            'Gerenciamento de tags com endereçamento S7/Modbus',
            'Sistema de alarmes com estados e severidades',
            'Gráficos de tendência em tempo real via WebSocket',
            'Geração de relatórios em PDF (ReportLab)',
            'Gestão de usuários com controle de acesso por perfil',
            'Loop de aquisição cíclico configurável (default 500ms)',
            'Reconexão automática com watchdog de conexão',
            'Arquitetura limpa: Clean Architecture + SOLID',
          ].map((f) => (
            <div key={f} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', padding: '4px 0' }}>
              <span style={{ color: 'var(--success)', flexShrink: 0 }}>✓</span>
              <span>{f}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
