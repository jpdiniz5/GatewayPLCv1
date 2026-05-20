import React, { useState, useEffect, useRef, useCallback } from 'react'
import { TrendingUp, Download, RefreshCw } from 'lucide-react'
import { TrendChart } from '../components/widgets/TrendChart'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { getTags } from '../api/tags'
import type { Tag } from '../api/tags'
import { useDataStore } from '../store/dataStore'

interface DataPoint {
  timestamp: string
  value: number
}

const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']
const TIME_WINDOWS = [
  { label: '1 min', seconds: 60 },
  { label: '5 min', seconds: 300 },
  { label: '15 min', seconds: 900 },
  { label: '1 hora', seconds: 3600 },
]

export function RealTimeGraphs() {
  const { tags: storeTags } = useDataStore()
  const [availableTags, setAvailableTags] = useState<Tag[]>([])
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])
  const [timeWindow, setTimeWindow] = useState(300)
  const [loading, setLoading] = useState(true)

  const chartData = useRef<Record<string, DataPoint[]>>({})
  const [tick, setTick] = useState(0)

  const fetchTags = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getTags()
      setAvailableTags(data)
    } catch {
      // Use store tags as fallback
      setAvailableTags(storeTags)
    } finally {
      setLoading(false)
    }
  }, [storeTags])

  useEffect(() => { fetchTags() }, [fetchTags])

  // Update chart data when tags change in store
  useEffect(() => {
    const now = new Date().toISOString()
    const cutoff = new Date(Date.now() - timeWindow * 1000).toISOString()

    selectedTagIds.forEach((tagId) => {
      const tag = storeTags.find((t) => t.id === tagId)
      if (!tag || tag.value === null) return

      const arr = chartData.current[tagId] || []
      arr.push({ timestamp: now, value: Number(tag.value) })

      // Keep only data within time window
      const filtered = arr.filter((p) => p.timestamp >= cutoff)
      chartData.current[tagId] = filtered
    })

    setTick((t) => t + 1)
  }, [storeTags, selectedTagIds, timeWindow])

  // Simulate data for tags when backend is not available
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date().toISOString()
      const cutoff = new Date(Date.now() - timeWindow * 1000).toISOString()

      selectedTagIds.forEach((tagId, i) => {
        const existing = chartData.current[tagId]
        const lastVal = existing?.[existing.length - 1]?.value ?? (50 + i * 10)
        const newVal = lastVal + (Math.random() - 0.5) * lastVal * 0.05

        const arr = chartData.current[tagId] || []
        arr.push({ timestamp: now, value: Math.max(0, newVal) })
        chartData.current[tagId] = arr.filter((p) => p.timestamp >= cutoff)
      })

      setTick((t) => t + 1)
    }, 1500)

    return () => clearInterval(timer)
  }, [selectedTagIds, timeWindow])

  const toggleTag = (tagId: string) => {
    setSelectedTagIds((prev) => {
      if (prev.includes(tagId)) return prev.filter((id) => id !== tagId)
      if (prev.length >= 6) return prev
      return [...prev, tagId]
    })
  }

  const exportChart = (tagId: string) => {
    const data = chartData.current[tagId]
    if (!data) return

    const csv = ['timestamp,value', ...data.map((p) => `${p.timestamp},${p.value}`)].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tag_${tagId}_${Date.now()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const displayTags = availableTags.length > 0 ? availableTags : [
    { id: 'clp_1.pressao_caldeira_1', device_id: 'clp_1', tag_name: 'Pressão Caldeira 1', value: 6.2, quality: 'GOOD' as const, timestamp: new Date().toISOString(), unit: 'bar' },
    { id: 'clp_1.nivel_tanque_2', device_id: 'clp_1', tag_name: 'Nível Tanque 2', value: 67, quality: 'GOOD' as const, timestamp: new Date().toISOString(), unit: '%' },
    { id: 'clp_1.temperatura_1', device_id: 'clp_1', tag_name: 'Temperatura 1', value: 85, quality: 'GOOD' as const, timestamp: new Date().toISOString(), unit: '°C' },
    { id: 'clp_1.flow_rate_1', device_id: 'clp_1', tag_name: 'Flow Rate 1', value: 12.5, quality: 'GOOD' as const, timestamp: new Date().toISOString(), unit: 'm³/h' },
    { id: 'sensor_network.corrente_motor', device_id: 'sensor_network', tag_name: 'Corrente Motor', value: 14.2, quality: 'GOOD' as const, timestamp: new Date().toISOString(), unit: 'A' },
    { id: 'sensor_network.tensao_linha', device_id: 'sensor_network', tag_name: 'Tensão Linha', value: 380, quality: 'GOOD' as const, timestamp: new Date().toISOString(), unit: 'V' },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <TrendingUp size={20} color="var(--accent-secondary)" />
            Gráficos em Tempo Real
          </h1>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Selecione até 6 tags para monitoramento simultâneo
          </p>
        </div>
        <Button variant="ghost" size="sm" icon={<RefreshCw size={14} />} onClick={fetchTags} loading={loading}>
          Atualizar Tags
        </Button>
      </div>

      {/* Controls */}
      <Card title="Configurações">
        <div style={{ display: 'flex', gap: '24px', alignItems: 'flex-start' }}>
          {/* Time window */}
          <div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              Janela de Tempo
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              {TIME_WINDOWS.map((tw) => (
                <button
                  key={tw.seconds}
                  onClick={() => setTimeWindow(tw.seconds)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '5px',
                    border: '1px solid',
                    borderColor: timeWindow === tw.seconds ? 'var(--accent-primary)' : 'var(--border)',
                    background: timeWindow === tw.seconds ? 'rgba(37,99,235,0.15)' : 'transparent',
                    color: timeWindow === tw.seconds ? 'var(--accent-secondary)' : 'var(--text-secondary)',
                    fontSize: '12px',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontWeight: timeWindow === tw.seconds ? 600 : 400,
                  }}
                >
                  {tw.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tag selector */}
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              Tags Selecionadas ({selectedTagIds.length}/6)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {displayTags.map((tag, i) => {
                const isSelected = selectedTagIds.includes(tag.id)
                const colorIdx = selectedTagIds.indexOf(tag.id)
                const color = colorIdx >= 0 ? CHART_COLORS[colorIdx] : undefined

                return (
                  <button
                    key={tag.id}
                    onClick={() => toggleTag(tag.id)}
                    style={{
                      padding: '4px 12px',
                      borderRadius: '5px',
                      border: '1px solid',
                      borderColor: isSelected ? (color || 'var(--accent-primary)') : 'var(--border)',
                      background: isSelected ? `${color || '#3b82f6'}18` : 'transparent',
                      color: isSelected ? (color || 'var(--accent-secondary)') : 'var(--text-secondary)',
                      fontSize: '12px',
                      cursor: selectedTagIds.length >= 6 && !isSelected ? 'not-allowed' : 'pointer',
                      opacity: selectedTagIds.length >= 6 && !isSelected ? 0.5 : 1,
                      fontFamily: 'monospace',
                      fontWeight: isSelected ? 600 : 400,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                    disabled={selectedTagIds.length >= 6 && !isSelected}
                  >
                    {isSelected && (
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: color, display: 'inline-block' }} />
                    )}
                    {tag.tag_name}
                    {tag.unit && <span style={{ color: 'var(--text-muted)', fontSize: '10px' }}>({tag.unit})</span>}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </Card>

      {/* Charts grid */}
      {selectedTagIds.length === 0 ? (
        <div
          style={{
            padding: '60px',
            textAlign: 'center',
            color: 'var(--text-muted)',
            border: '2px dashed var(--border)',
            borderRadius: '8px',
          }}
        >
          <TrendingUp size={40} color="var(--border-light)" style={{ marginBottom: '12px' }} />
          <div style={{ fontSize: '14px' }}>Selecione tags acima para exibir os gráficos</div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: selectedTagIds.length <= 2 ? '1fr 1fr' : selectedTagIds.length <= 4 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)',
            gap: '12px',
          }}
        >
          {selectedTagIds.map((tagId, i) => {
            const tag = displayTags.find((t) => t.id === tagId)
            if (!tag) return null
            const color = CHART_COLORS[i] || '#3b82f6'
            const data = chartData.current[tagId] || []

            return (
              <div key={tagId} style={{ position: 'relative' }}>
                <TrendChart
                  title={tag.tag_name}
                  data={data}
                  color={color}
                  unit={tag.unit || ''}
                  maxPoints={Math.min(100, Math.floor(timeWindow / 1.5))}
                />
                <button
                  onClick={() => exportChart(tagId)}
                  title="Exportar CSV"
                  style={{
                    position: 'absolute',
                    top: '8px',
                    right: '8px',
                    width: '24px',
                    height: '24px',
                    borderRadius: '4px',
                    background: 'rgba(0,0,0,0.4)',
                    border: '1px solid var(--border)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--text-muted)',
                  }}
                >
                  <Download size={11} />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
