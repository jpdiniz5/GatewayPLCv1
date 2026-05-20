import client from './client'

export interface Device {
  id: string
  name: string
  protocol: 'S7' | 'MODBUS' | 'MQTT' | 'OPCUA' | 'ETHERNETIP'
  ip: string
  port: number
  rack?: number
  slot?: number
  status: 'CONNECTED' | 'DISCONNECTED' | 'ERROR' | 'CONNECTING'
  tag_count: number
  description?: string
}

export type DeviceCreateData = Omit<Device, 'id' | 'status' | 'tag_count'>
export type DeviceUpdateData = Partial<DeviceCreateData>

export async function getDevices(): Promise<Device[]> {
  const response = await client.get<Device[]>('/devices')
  return response.data
}

export async function getDevice(id: string): Promise<Device> {
  const response = await client.get<Device>(`/devices/${id}`)
  return response.data
}

export async function addDevice(data: DeviceCreateData): Promise<Device> {
  const response = await client.post<Device>('/devices', data)
  return response.data
}

export async function updateDevice(id: string, data: DeviceUpdateData): Promise<Device> {
  const response = await client.put<Device>(`/devices/${id}`, data)
  return response.data
}

export async function deleteDevice(id: string): Promise<void> {
  await client.delete(`/devices/${id}`)
}

export async function connectDevice(id: string): Promise<void> {
  await client.post(`/devices/${id}/connect`)
}

export async function disconnectDevice(id: string): Promise<void> {
  await client.post(`/devices/${id}/disconnect`)
}
