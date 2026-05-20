import client from './client'
import type { User } from './auth'

export interface UserCreateData {
  username: string
  email: string
  password: string
  role: 'ADMIN' | 'OPERATOR' | 'VIEWER'
}

export interface UserUpdateData {
  username?: string
  email?: string
  password?: string
  role?: 'ADMIN' | 'OPERATOR' | 'VIEWER'
  is_active?: boolean
}

export async function getUsers(): Promise<User[]> {
  const response = await client.get<User[]>('/users')
  return response.data
}

export async function createUser(data: UserCreateData): Promise<User> {
  const response = await client.post<User>('/users', data)
  return response.data
}

export async function updateUser(id: number, data: UserUpdateData): Promise<User> {
  const response = await client.put<User>(`/users/${id}`, data)
  return response.data
}

export async function deleteUser(id: number): Promise<void> {
  await client.delete(`/users/${id}`)
}

export async function toggleUserActive(id: number, is_active: boolean): Promise<User> {
  const response = await client.patch<User>(`/users/${id}/active`, { is_active })
  return response.data
}
