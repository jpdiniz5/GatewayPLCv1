import React, { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { TopBar } from './TopBar'
import { Sidebar } from './Sidebar'
import { useWebSocket } from '../../hooks/useWebSocket'
import { useDataStore } from '../../store/dataStore'
import { getDevices } from '../../api/devices'

export function Layout() {
  useWebSocket()
  const setDevices = useDataStore((s) => s.setDevices)

  useEffect(() => {
    getDevices().then(setDevices).catch(() => {})
  }, [setDevices])

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        background: 'var(--bg-primary)',
        overflow: 'hidden',
      }}
    >
      <TopBar />
      <div
        style={{
          display: 'flex',
          flex: 1,
          overflow: 'hidden',
        }}
      >
        <Sidebar />
        <main
          style={{
            flex: 1,
            overflow: 'auto',
            padding: '20px',
            background: 'var(--bg-primary)',
          }}
        >
          <Outlet />
        </main>
      </div>
    </div>
  )
}
