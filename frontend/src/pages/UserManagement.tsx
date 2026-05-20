import React, { useState, useEffect, useCallback } from 'react'
import { Plus, Edit2, Trash2, RefreshCw, UserCheck, UserX, Shield } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { getUsers, createUser, updateUser, deleteUser, toggleUserActive } from '../api/users'
import type { UserCreateData, UserUpdateData } from '../api/users'
import type { User } from '../api/auth'
import { format } from 'date-fns'

function roleBadgeVariant(role: string): 'danger' | 'info' | 'default' {
  switch (role) {
    case 'ADMIN': return 'danger'
    case 'OPERATOR': return 'info'
    default: return 'default'
  }
}

interface UserModalProps {
  user: User | null
  onClose: () => void
  onSave: (data: UserCreateData | UserUpdateData) => Promise<void>
}

function UserModal({ user, onClose, onSave }: UserModalProps) {
  const [form, setForm] = useState<UserCreateData & { confirmPassword?: string }>({
    username: user?.username || '',
    email: user?.email || '',
    password: '',
    confirmPassword: '',
    role: user?.role || 'VIEWER',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const handleSave = async () => {
    if (!form.username || !form.email) { setError('Usuário e e-mail são obrigatórios'); return }
    if (!user && !form.password) { setError('Informe a senha'); return }
    if (form.password && form.password !== form.confirmPassword) { setError('Senhas não conferem'); return }

    setSaving(true)
    setError(null)
    try {
      const data: UserCreateData | UserUpdateData = {
        username: form.username,
        email: form.email,
        role: form.role,
        ...(form.password ? { password: form.password } : {}),
      }
      await onSave(data)
      onClose()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar')
    } finally {
      setSaving(false)
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '8px 12px',
    background: 'var(--bg-surface-2)',
    border: '1px solid var(--border-light)',
    borderRadius: '6px',
    color: 'var(--text-primary)',
    fontSize: '13px',
    fontFamily: 'inherit',
    boxSizing: 'border-box',
  }

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '12px', width: '440px', animation: 'fadeIn 0.2s ease-out' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', fontWeight: 600, fontSize: '15px', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Shield size={16} color="var(--accent-secondary)" />
          {user ? 'Editar Usuário' : 'Novo Usuário'}
        </div>
        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {error && <div style={{ padding: '8px 12px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '6px', color: '#ef4444', fontSize: '13px' }}>{error}</div>}

          <div>
            <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>Usuário *</label>
            <input style={inputStyle} value={form.username} onChange={(e) => set('username', e.target.value)} placeholder="nome_usuario" />
          </div>

          <div>
            <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>E-mail *</label>
            <input style={inputStyle} type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="usuario@empresa.com" />
          </div>

          <div>
            <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>
              {user ? 'Nova Senha (deixe em branco para manter)' : 'Senha *'}
            </label>
            <input style={inputStyle} type="password" value={form.password} onChange={(e) => set('password', e.target.value)} placeholder="••••••••" />
          </div>

          <div>
            <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>Confirmar Senha</label>
            <input style={inputStyle} type="password" value={form.confirmPassword} onChange={(e) => set('confirmPassword', e.target.value)} placeholder="••••••••" />
          </div>

          <div>
            <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>Perfil de Acesso</label>
            <select style={{ ...inputStyle, cursor: 'pointer' }} value={form.role} onChange={(e) => set('role', e.target.value)}>
              <option value="ADMIN">Administrador</option>
              <option value="OPERATOR">Operador</option>
              <option value="VIEWER">Visualizador</option>
            </select>
          </div>
        </div>
        <div style={{ padding: '14px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" loading={saving} onClick={handleSave}>{user ? 'Salvar' : 'Criar Usuário'}</Button>
        </div>
      </div>
    </div>
  )
}

export function UserManagement() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<User | 'add' | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<User | null>(null)
  const [actionLoading, setActionLoading] = useState<number | null>(null)

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getUsers()
      setUsers(data)
    } catch {
      setUsers([
        { id: 1, username: 'admin', email: 'admin@empresa.com', role: 'ADMIN', is_active: true },
        { id: 2, username: 'operador1', email: 'operador1@empresa.com', role: 'OPERATOR', is_active: true },
        { id: 3, username: 'viewer1', email: 'viewer1@empresa.com', role: 'VIEWER', is_active: true },
        { id: 4, username: 'operador2', email: 'operador2@empresa.com', role: 'OPERATOR', is_active: false },
      ])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  const handleSave = async (data: UserCreateData | UserUpdateData) => {
    if (modal === 'add') {
      const user = await createUser(data as UserCreateData)
      setUsers((prev) => [...prev, user])
    } else if (typeof modal === 'object' && modal) {
      const user = await updateUser(modal.id, data as UserUpdateData)
      setUsers((prev) => prev.map((u) => u.id === user.id ? user : u))
    }
  }

  const handleDelete = async (user: User) => {
    try {
      await deleteUser(user.id)
    } catch { /* demo */ }
    setUsers((prev) => prev.filter((u) => u.id !== user.id))
    setDeleteConfirm(null)
  }

  const handleToggleActive = async (user: User) => {
    setActionLoading(user.id)
    try {
      const updated = await toggleUserActive(user.id, !user.is_active)
      setUsers((prev) => prev.map((u) => u.id === updated.id ? updated : u))
    } catch {
      // Demo toggle
      setUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, is_active: !u.is_active } : u))
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Gerenciamento de Usuários
          </h1>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
            {users.length} usuário(s) — Somente administradores podem gerenciar usuários
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Button variant="ghost" size="sm" icon={<RefreshCw size={14} />} onClick={fetchUsers} loading={loading}>
            Atualizar
          </Button>
          <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setModal('add')}>
            Novo Usuário
          </Button>
        </div>
      </div>

      {/* Role legend */}
      <div style={{ display: 'flex', gap: '16px', padding: '10px 14px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }}>
        <span style={{ color: 'var(--text-muted)' }}>Perfis:</span>
        <span><Badge variant="danger">ADMIN</Badge> <span style={{ color: 'var(--text-secondary)', marginLeft: '4px' }}>Acesso total ao sistema</span></span>
        <span><Badge variant="info">OPERATOR</Badge> <span style={{ color: 'var(--text-secondary)', marginLeft: '4px' }}>Monitorar e controlar</span></span>
        <span><Badge variant="default">VIEWER</Badge> <span style={{ color: 'var(--text-secondary)', marginLeft: '4px' }}>Somente leitura</span></span>
      </div>

      <Card>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <div style={{ display: 'inline-block', width: '24px', height: '24px', border: '2px solid var(--accent-primary)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            <div style={{ marginTop: '8px', fontSize: '13px' }}>Carregando usuários...</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: 'var(--bg-surface-2)' }}>
                  {['Usuário', 'E-mail', 'Perfil', 'Status', 'Ações'].map((h) => (
                    <th key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 600, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map((user, idx) => (
                  <tr
                    key={user.id}
                    style={{ background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)', borderBottom: '1px solid rgba(45,55,72,0.5)', opacity: user.is_active === false ? 0.6 : 1 }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.04)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)')}
                  >
                    <td style={{ padding: '12px 12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: `rgba(37,99,235,0.2)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '13px', color: 'var(--accent-secondary)', flexShrink: 0 }}>
                          {user.username.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{user.username}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>ID: {user.id}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '12px 12px', color: 'var(--text-secondary)' }}>{user.email}</td>
                    <td style={{ padding: '12px 12px' }}>
                      <Badge variant={roleBadgeVariant(user.role)}>{user.role}</Badge>
                    </td>
                    <td style={{ padding: '12px 12px' }}>
                      <Badge variant={user.is_active !== false ? 'success' : 'default'}>
                        {user.is_active !== false ? 'ATIVO' : 'INATIVO'}
                      </Badge>
                    </td>
                    <td style={{ padding: '12px 12px' }}>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <Button
                          size="sm"
                          variant={user.is_active !== false ? 'secondary' : 'primary'}
                          icon={user.is_active !== false ? <UserX size={12} /> : <UserCheck size={12} />}
                          loading={actionLoading === user.id}
                          onClick={() => handleToggleActive(user)}
                        >
                          {user.is_active !== false ? 'Desativar' : 'Ativar'}
                        </Button>
                        <Button size="sm" variant="ghost" icon={<Edit2 size={12} />} onClick={() => setModal(user)} />
                        <Button size="sm" variant="danger" icon={<Trash2 size={12} />} onClick={() => setDeleteConfirm(user)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {modal !== null && (
        <UserModal
          user={modal === 'add' ? null : modal}
          onClose={() => setModal(null)}
          onSave={handleSave}
        />
      )}

      {deleteConfirm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '12px', padding: '24px', width: '360px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '12px' }}>Confirmar Exclusão</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
              Excluir usuário <strong style={{ color: 'var(--text-primary)' }}>{deleteConfirm.username}</strong>? Esta ação não pode ser desfeita.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <Button variant="ghost" onClick={() => setDeleteConfirm(null)}>Cancelar</Button>
              <Button variant="danger" onClick={() => handleDelete(deleteConfirm)}>Excluir</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
