import client from './client'

export interface Tag {
  id: string
  tag_id?: string
  device_id: string
  device_name?: string
  tag_name: string
  address?: string
  data_type?: string
  value: number | string | boolean | null
  quality: 'GOOD' | 'BAD' | 'UNCERTAIN'
  timestamp: string
  unit?: string
  description?: string
  alarm_high?: number
  alarm_low?: number
  read_only?: boolean
}

export interface TagHistory {
  timestamp: string
  value: number | string | boolean | null
  quality: 'GOOD' | 'BAD' | 'UNCERTAIN'
}

export interface TagCreateData {
  device_id: string
  tag_name: string
  address?: string
  db_number?: number
  byte_offset?: number
  bit_offset?: number
  data_type?: string
  unit?: string
  description?: string
  read_only?: boolean
  scan_rate_ms?: number
  alarm_high?: number
  alarm_low?: number
}

export type TagUpdateData = Partial<TagCreateData>

export async function getTags(deviceId?: string): Promise<Tag[]> {
  const params = deviceId ? { device_id: deviceId } : {}
  const response = await client.get<Tag[]>('/tags', { params })
  return response.data
}

export async function getTag(id: string): Promise<Tag> {
  const response = await client.get<Tag>(`/tags/${id}`)
  return response.data
}

export async function getTagHistory(
  id: string,
  from: string,
  to: string
): Promise<TagHistory[]> {
  const response = await client.get<TagHistory[]>(`/tags/${id}/history`, {
    params: { from, to },
  })
  return response.data
}

export async function writeTag(id: string, value: number | string | boolean): Promise<void> {
  await client.post(`/tags/${id}/write`, { value })
}

export async function addTag(data: TagCreateData): Promise<Tag> {
  const response = await client.post<Tag>('/tags', data)
  return response.data
}

export async function updateTag(id: string, data: TagUpdateData): Promise<Tag> {
  const response = await client.put<Tag>(`/tags/${id}`, data)
  return response.data
}

export async function deleteTag(id: string): Promise<void> {
  await client.delete(`/tags/${id}`)
}
