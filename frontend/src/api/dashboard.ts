import client from './client'

export interface TagValueSummary {
  id: number
  tag_name: string
  device_name: string
  value: number | string | null
  unit?: string
  quality: 'GOOD' | 'BAD' | 'UNCERTAIN'
}

export interface DashboardSummary {
  online_devices: number
  total_devices: number
  total_tags: number
  active_alarms: number
  critical_alarms: number
  tag_values: TagValueSummary[]
}

export interface SystemInfo {
  version: string
  uptime: string
  db_status: 'CONNECTED' | 'DISCONNECTED' | 'ERROR'
  db_host: string
  acquisition_status: 'RUNNING' | 'STOPPED' | 'ERROR'
  websocket_clients: number
  start_time: string
  hostname: string
  platform: string
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const response = await client.get<DashboardSummary>('/dashboard/summary')
  return response.data
}

export async function getSystemInfo(): Promise<SystemInfo> {
  const response = await client.get<SystemInfo>('/system/info')
  return response.data
}
