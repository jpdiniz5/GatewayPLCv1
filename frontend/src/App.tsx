import React from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuthStore } from './store/authStore'
import { Layout } from './components/layout/Layout'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { Devices } from './pages/Devices'
import { Tags } from './pages/Tags'
import { RealTimeGraphs } from './pages/RealTimeGraphs'
import { AlarmsLogs } from './pages/AlarmsLogs'
import { Reports } from './pages/Reports'
import { UserManagement } from './pages/UserManagement'
import About from './pages/About'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore()
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="devices" element={<Devices />} />
        <Route path="tags" element={<Tags />} />
        <Route path="graphs" element={<RealTimeGraphs />} />
        <Route path="alarms" element={<AlarmsLogs />} />
        <Route path="reports" element={<Reports />} />
        <Route path="users" element={<UserManagement />} />
        <Route path="about" element={<About />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
