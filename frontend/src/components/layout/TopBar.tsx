import React from 'react'
import { Settings, LogOut, Cpu } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { useDataStore } from '../../store/dataStore'
import { StatusLED } from '../ui/StatusLED'

export function TopBar() {
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const { wsConnected } = useDataStore()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <header
      style={{
        height: '60px',
        background: 'var(--bg-surface)',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 20px',
        flexShrink: 0,
        zIndex: 100,
      }}
    >
      {/* Left side */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              background: 'linear-gradient(135deg, #2563eb, #3b82f6)',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Cpu size={18} color="white" />
          </div>
          <span
            style={{
              fontSize: '16px',
              fontWeight: 700,
              color: 'var(--accent-secondary)',
              letterSpacing: '0.02em',
            }}
          >
            PLC Gateway
          </span>
        </div>

        {/* System status */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '4px 12px',
            background: 'var(--bg-surface-2)',
            borderRadius: '20px',
            border: '1px solid var(--border)',
          }}
        >
          <StatusLED
            status={wsConnected ? 'connected' : 'offline'}
            label={wsConnected ? 'SISTEMA: ONLINE' : 'SISTEMA: OFFLINE'}
            size={7}
          />
        </div>
      </div>

      {/* Right side */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {/* User info */}
        <div style={{ textAlign: 'right' }}>
          <div
            style={{
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--text-primary)',
            }}
          >
            {user?.username ?? 'Usuário'}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {user?.role ?? ''}
          </div>
        </div>

        {/* Settings button */}
        <button
          onClick={() => navigate('/about')}
          title="Configurações"
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '6px',
            background: 'transparent',
            border: '1px solid var(--border)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-secondary)',
          }}
        >
          <Settings size={16} />
        </button>

        {/* Logout button */}
        <button
          onClick={handleLogout}
          title="Sair"
          style={{
            height: '34px',
            padding: '0 12px',
            borderRadius: '6px',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            color: '#ef4444',
            fontSize: '13px',
            fontWeight: 500,
          }}
        >
          <LogOut size={14} />
          Sair
        </button>
      </div>
    </header>
  )
}
