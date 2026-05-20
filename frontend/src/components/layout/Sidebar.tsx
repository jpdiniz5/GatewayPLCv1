import React, { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Server,
  Tag,
  TrendingUp,
  Bell,
  FileText,
  Users,
  Info,
  ChevronDown,
  ChevronRight,
  Cpu,
  FilePlus,
  Activity,
} from 'lucide-react'
import { useDataStore } from '../../store/dataStore'

interface NavItem {
  label: string
  icon: React.ReactNode
  path?: string
  badge?: number
  children?: NavItem[]
}

export function Sidebar() {
  const navigate = useNavigate()
  const location = useLocation()
  const alarms = useDataStore((s) => s.alarms)
  const devices = useDataStore((s) => s.devices)
  const activeAlarmCount = alarms.filter((a) => a.state === 'ACTIVE').length

  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set(['Dispositivos']))

  const deviceChildren: NavItem[] = devices.map((d) => ({
    label: d.name,
    icon: <Activity size={13} />,
    path: `/tags?device_id=${d.id}`,
  }))

  const navItems: NavItem[] = [
    {
      label: 'Dashboard',
      icon: <LayoutDashboard size={16} />,
      path: '/dashboard',
    },
    {
      label: 'Dispositivos',
      icon: <Server size={16} />,
      path: '/devices',
      children: deviceChildren,
    },
    {
      label: 'Tags',
      icon: <Tag size={16} />,
      path: '/tags',
    },
    {
      label: 'Gráficos em Tempo Real',
      icon: <TrendingUp size={16} />,
      path: '/graphs',
    },
    {
      label: 'Alarmes & Logs',
      icon: <Bell size={16} />,
      path: '/alarms',
      badge: activeAlarmCount,
    },
    {
      label: 'Relatórios',
      icon: <FileText size={16} />,
      path: '/reports',
      children: [
        {
          label: 'Gerar PDF',
          icon: <FilePlus size={13} />,
          path: '/reports',
        },
      ],
    },
    {
      label: 'Usuários',
      icon: <Users size={16} />,
      path: '/users',
    },
    {
      label: 'Sobre',
      icon: <Info size={16} />,
      path: '/about',
    },
  ]

  const toggleExpand = (label: string) => {
    setExpandedItems((prev) => {
      const next = new Set(prev)
      if (next.has(label)) {
        next.delete(label)
      } else {
        next.add(label)
      }
      return next
    })
  }

  const isActive = (path?: string) => {
    if (!path) return false
    const qIdx = path.indexOf('?')
    if (qIdx === -1) return location.pathname === path
    const pathPart = path.slice(0, qIdx)
    const queryPart = path.slice(qIdx + 1)
    if (location.pathname !== pathPart) return false
    const params = new URLSearchParams(queryPart)
    const locParams = new URLSearchParams(location.search)
    for (const [k, v] of params) {
      if (locParams.get(k) !== v) return false
    }
    return true
  }

  function renderNavItems(items: NavItem[], depth = 0): React.ReactNode {
    return items.map((item) => {
      const hasChildren = item.children && item.children.length > 0
      const expanded = expandedItems.has(item.label)
      const active = isActive(item.path)

      return (
        <div key={item.label + depth}>
          <div
            onClick={() => {
              if (hasChildren) {
                toggleExpand(item.label)
                if (item.path) navigate(item.path)
              } else if (item.path) {
                navigate(item.path)
              }
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: `8px ${depth === 0 ? 16 : depth === 1 ? 28 : 40}px`,
              cursor: 'pointer',
              borderRadius: '0',
              background: active
                ? 'rgba(37, 99, 235, 0.15)'
                : 'transparent',
              borderLeft: active
                ? '3px solid var(--accent-primary)'
                : '3px solid transparent',
              color: active ? 'var(--accent-secondary)' : depth === 0 ? 'var(--text-secondary)' : 'var(--text-muted)',
              fontSize: depth === 0 ? '13px' : depth === 1 ? '12px' : '11px',
              fontWeight: active ? 600 : 400,
              userSelect: 'none',
              transition: 'background 150ms, color 150ms',
            }}
            onMouseEnter={(e) => {
              if (!active) {
                (e.currentTarget as HTMLDivElement).style.background = 'rgba(255,255,255,0.04)'
              }
            }}
            onMouseLeave={(e) => {
              if (!active) {
                (e.currentTarget as HTMLDivElement).style.background = 'transparent'
              }
            }}
          >
            <span style={{ flexShrink: 0 }}>{item.icon}</span>
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {item.label}
            </span>
            {item.badge !== undefined && item.badge > 0 && (
              <span
                style={{
                  background: '#ef4444',
                  color: 'white',
                  fontSize: '10px',
                  fontWeight: 700,
                  padding: '1px 6px',
                  borderRadius: '999px',
                  minWidth: '18px',
                  textAlign: 'center',
                  flexShrink: 0,
                }}
              >
                {item.badge}
              </span>
            )}
            {hasChildren && (
              <span style={{ flexShrink: 0, color: 'var(--text-muted)' }}>
                {expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              </span>
            )}
          </div>

          {hasChildren && expanded && (
            <div>{renderNavItems(item.children!, depth + 1)}</div>
          )}
        </div>
      )
    })
  }

  return (
    <aside
      style={{
        width: '240px',
        background: 'var(--bg-surface)',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        overflowY: 'auto',
        overflowX: 'hidden',
      }}
    >
      {/* Logo area */}
      <div
        style={{
          padding: '20px 16px',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <div
          style={{
            width: '36px',
            height: '36px',
            background: 'linear-gradient(135deg, #1d4ed8, #3b82f6)',
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Cpu size={20} color="white" />
        </div>
        <div>
          <div
            style={{
              fontSize: '14px',
              fontWeight: 700,
              color: 'var(--text-primary)',
              lineHeight: 1.2,
            }}
          >
            PLC Gateway
          </div>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', letterSpacing: '0.1em' }}>
            SCADA v1.0.0
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav style={{ flex: 1, paddingTop: '8px', paddingBottom: '8px' }}>
        {renderNavItems(navItems)}
      </nav>

      {/* Footer */}
      <div
        style={{
          padding: '12px 16px',
          borderTop: '1px solid var(--border)',
          fontSize: '10px',
          color: 'var(--text-muted)',
          textAlign: 'center',
        }}
      >
        © 2024 João Paulo Diniz
      </div>
    </aside>
  )
}
