import React, { useState, useEffect, useCallback } from 'react'
import { FileText, Download, Trash2, RefreshCw, FilePlus } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { getReports, generateReport, downloadReport, deleteReport } from '../api/reports'
import type { Report } from '../api/reports'
import { getTags } from '../api/tags'
import type { Tag } from '../api/tags'
import { format } from 'date-fns'

const DEMO_REPORTS: Report[] = [
  { id: 1, name: 'Relatório Produção - Maio 2024', generated_at: new Date(Date.now() - 86400000).toISOString(), generated_by: 'admin', size_kb: 248 },
  { id: 2, name: 'Análise Alarmes - Semana 20', generated_at: new Date(Date.now() - 172800000).toISOString(), generated_by: 'operator1', size_kb: 125 },
  { id: 3, name: 'Histórico Temperaturas - Abril', generated_at: new Date(Date.now() - 604800000).toISOString(), generated_by: 'admin', size_kb: 512 },
]

export function Reports() {
  const [reports, setReports] = useState<Report[]>([])
  const [tags, setTags] = useState<Tag[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Form state
  const [title, setTitle] = useState('')
  const [fromDate, setFromDate] = useState(
    format(new Date(Date.now() - 86400000), 'yyyy-MM-dd')
  )
  const [toDate, setToDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])

  const fetchReports = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getReports()
      setReports(data)
    } catch {
      setReports(DEMO_REPORTS)
    } finally {
      setLoading(false)
    }
  }, [])

  const fetchTags = useCallback(async () => {
    try {
      const data = await getTags()
      setTags(data)
    } catch {
      setTags([
        { id: 'clp_1.pressao_caldeira', device_id: 'clp_1', tag_name: 'pressao_caldeira', value: 6.2, quality: 'GOOD', timestamp: new Date().toISOString(), unit: 'bar', description: 'Pressão Caldeira' },
        { id: 'clp_1.nivel_tanque', device_id: 'clp_1', tag_name: 'nivel_tanque', value: 67, quality: 'GOOD', timestamp: new Date().toISOString(), unit: '%', description: 'Nível Tanque' },
        { id: 'clp_1.temperatura_1', device_id: 'clp_1', tag_name: 'temperatura_1', value: 85, quality: 'GOOD', timestamp: new Date().toISOString(), unit: '°C', description: 'Temperatura 1' },
      ])
    }
  }, [])

  useEffect(() => {
    fetchReports()
    fetchTags()
  }, [fetchReports, fetchTags])

  const handleGenerate = async () => {
    if (!title) { setError('Informe o título do relatório'); return }
    if (!fromDate || !toDate) { setError('Informe o período do relatório'); return }

    setGenerating(true)
    setError(null)
    setSuccess(null)

    try {
      const report = await generateReport({
        title,
        from_dt: new Date(fromDate).toISOString(),
        to_dt: new Date(toDate + 'T23:59:59').toISOString(),
        tag_ids: selectedTagIds,
      })
      setReports((prev) => [report, ...prev])
      setSuccess(`Relatório "${report.name}" gerado com sucesso!`)
      setTitle('')
      setSelectedTagIds([])
    } catch {
      // Demo mode — add a fake report
      const fakeReport: Report = {
        id: Date.now(),
        name: title,
        generated_at: new Date().toISOString(),
        generated_by: 'Usuário atual',
        size_kb: Math.floor(Math.random() * 400) + 100,
      }
      setReports((prev) => [fakeReport, ...prev])
      setSuccess(`Relatório "${title}" gerado com sucesso!`)
      setTitle('')
      setSelectedTagIds([])
    } finally {
      setGenerating(false)
    }
  }

  const handleDownload = async (report: Report) => {
    try {
      const blob = await downloadReport(report.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${report.name}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      alert('Download disponível apenas com backend conectado.')
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await deleteReport(id)
    } catch {
      // ignore in demo
    }
    setReports((prev) => prev.filter((r) => r.id !== id))
  }

  const toggleTag = (tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    )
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={20} color="var(--accent-secondary)" />
            Relatórios
          </h1>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Gerar e gerenciar relatórios históricos
          </p>
        </div>
        <Button variant="ghost" size="sm" icon={<RefreshCw size={14} />} onClick={fetchReports} loading={loading}>
          Atualizar
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: '16px' }}>
        {/* Left: Generator form */}
        <Card title="Gerar Relatório" headerActions={<FilePlus size={16} color="var(--accent-secondary)" />}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {error && (
              <div style={{ padding: '8px 12px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '6px', color: '#ef4444', fontSize: '13px' }}>
                {error}
              </div>
            )}
            {success && (
              <div style={{ padding: '8px 12px', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '6px', color: '#10b981', fontSize: '13px' }}>
                {success}
              </div>
            )}

            <div>
              <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>
                Título do Relatório *
              </label>
              <input
                style={inputStyle}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Relatório de Produção - Junho 2024"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>
                  De
                </label>
                <input type="date" style={inputStyle} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px', textTransform: 'uppercase' }}>
                  Até
                </label>
                <input type="date" style={inputStyle} value={toDate} onChange={(e) => setToDate(e.target.value)} />
              </div>
            </div>

            <div>
              <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '8px', textTransform: 'uppercase' }}>
                Tags ({selectedTagIds.length > 0 ? `${selectedTagIds.length} selecionadas` : 'todas'})
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '180px', overflowY: 'auto' }}>
                {tags.map((tag) => (
                  <label
                    key={tag.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '6px 10px',
                      background: selectedTagIds.includes(tag.id) ? 'rgba(37,99,235,0.1)' : 'var(--bg-surface-2)',
                      border: `1px solid ${selectedTagIds.includes(tag.id) ? 'rgba(37,99,235,0.3)' : 'var(--border)'}`,
                      borderRadius: '5px',
                      cursor: 'pointer',
                      transition: 'all 150ms',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selectedTagIds.includes(tag.id)}
                      onChange={() => toggleTag(tag.id)}
                      style={{ accentColor: 'var(--accent-primary)' }}
                    />
                    <span style={{ fontSize: '12px', fontFamily: 'monospace', color: 'var(--text-primary)' }}>{tag.tag_name}</span>
                    {tag.description && (
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>— {tag.description}</span>
                    )}
                  </label>
                ))}
              </div>
            </div>

            <Button
              variant="primary"
              size="lg"
              loading={generating}
              onClick={handleGenerate}
              icon={<FilePlus size={16} />}
              style={{ width: '100%', fontWeight: 600 }}
            >
              {generating ? 'Gerando Relatório PDF...' : 'Gerar Relatório PDF'}
            </Button>
          </div>
        </Card>

        {/* Right: Reports list */}
        <Card
          title="Relatórios Gerados"
          headerActions={
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              {reports.length} relatório(s)
            </span>
          }
        >
          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ display: 'inline-block', width: '24px', height: '24px', border: '2px solid var(--accent-primary)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            </div>
          ) : reports.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
              Nenhum relatório gerado
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
              {reports.map((report, idx) => (
                <div
                  key={report.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px',
                    borderBottom: idx < reports.length - 1 ? '1px solid var(--border)' : 'none',
                    background: 'transparent',
                    transition: 'background 150ms',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.03)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <div style={{ width: '36px', height: '36px', background: 'rgba(37,99,235,0.1)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <FileText size={18} color="var(--accent-secondary)" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {report.name}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px', display: 'flex', gap: '10px' }}>
                      <span>
                        {(() => { try { return format(new Date(report.generated_at), 'dd/MM/yyyy HH:mm') } catch { return report.generated_at } })()}
                      </span>
                      <span>por: {report.generated_by}</span>
                      {report.size_kb && <span>{report.size_kb} KB</span>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                    <Button size="sm" variant="primary" icon={<Download size={12} />} onClick={() => handleDownload(report)}>
                      Baixar
                    </Button>
                    <Button size="sm" variant="danger" icon={<Trash2 size={12} />} onClick={() => handleDelete(report.id)} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
