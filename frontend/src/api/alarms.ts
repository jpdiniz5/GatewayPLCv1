import client from './client'

export interface Alarm {
  id: number
  tag_id: number
  tag_name: string
  device_name: string
  message: string
  severity: 'WARNING' | 'CRITICAL' | 'EMERGENCY'
  state: 'ACTIVE' | 'ACKNOWLEDGED' | 'CLEARED'
  trigger_value: number | string
  triggered_at: string
  acknowledged_at?: string
  acknowledged_by?: string
}

export interface AlarmsFilter {
  severity?: string
  state?: string
  device_id?: number
  from?: string
  to?: string
}

export async function getAlarms(params?: AlarmsFilter): Promise<Alarm[]> {
  const response = await client.get<Alarm[]>('/alarms', { params })
  return response.data
}

export async function acknowledgeAlarm(id: number): Promise<void> {
  await client.post(`/alarms/${id}/acknowledge`)
}
