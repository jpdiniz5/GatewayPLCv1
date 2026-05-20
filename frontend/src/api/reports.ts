import client from './client'

export interface Report {
  id: number
  name: string
  generated_at: string
  generated_by: string
  file_path?: string
  size_kb?: number
}

export interface ReportParams {
  title: string
  from_dt: string
  to_dt: string
  tag_ids: string[]
}

export async function getReports(): Promise<Report[]> {
  const response = await client.get<Report[]>('/reports')
  return response.data
}

export async function generateReport(params: ReportParams): Promise<Report> {
  const response = await client.post<Report>('/reports/generate', params)
  return response.data
}

export async function downloadReport(id: number): Promise<Blob> {
  const response = await client.get(`/reports/${id}/download`, {
    responseType: 'blob',
  })
  return response.data
}

export async function deleteReport(id: number): Promise<void> {
  await client.delete(`/reports/${id}`)
}
