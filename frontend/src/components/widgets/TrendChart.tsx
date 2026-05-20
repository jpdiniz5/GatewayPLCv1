import React from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'
import { format } from 'date-fns'

interface DataPoint {
  timestamp: string
  value: number
}

interface TrendChartProps {
  title: string
  data: DataPoint[]
  color?: string
  unit?: string
  maxPoints?: number
}

interface CustomTooltipProps {
  active?: boolean
  payload?: Array<{ value: number }>
  label?: string
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null

  return (
    <div
      style={{
        background: 'var(--bg-surface-2)',
        border: '1px solid var(--border-light)',
        borderRadius: '6px',
        padding: '8px 12px',
        fontSize: '12px',
      }}
    >
      <div style={{ color: 'var(--text-muted)', marginBottom: '2px' }}>{label}</div>
      <div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
        {payload[0]?.value?.toFixed(2)}
      </div>
    </div>
  )
}

export function TrendChart({
  title,
  data,
  color = '#3b82f6',
  unit = '',
  maxPoints = 50,
}: TrendChartProps) {
  const sliced = data.slice(-maxPoints)
  const currentValue = sliced[sliced.length - 1]?.value

  const formatted = sliced.map((d) => ({
    ...d,
    label: (() => {
      try {
        return format(new Date(d.timestamp), 'HH:mm:ss')
      } catch {
        return d.timestamp
      }
    })(),
  }))

  const values = sliced.map((d) => d.value).filter((v) => v !== null && v !== undefined)
  const min = values.length ? Math.min(...values) : 0
  const max = values.length ? Math.max(...values) : 100
  const padding = (max - min) * 0.15 || 1

  return (
    <div
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        borderRadius: '8px',
        padding: '12px',
        height: '180px',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '8px',
        }}
      >
        <span
          style={{
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--text-secondary)',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}
        >
          {title}
        </span>
        <span
          style={{
            fontSize: '18px',
            fontWeight: 700,
            color: color,
          }}
        >
          {currentValue !== undefined ? `${currentValue.toFixed(2)} ${unit}` : '--'}
        </span>
      </div>

      {/* Chart */}
      <div style={{ flex: 1, minHeight: 0 }}>
        {formatted.length === 0 ? (
          <div
            style={{
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-muted)',
              fontSize: '12px',
            }}
          >
            Aguardando dados...
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={formatted} margin={{ top: 2, right: 4, left: -20, bottom: 2 }}>
              <XAxis
                dataKey="label"
                tick={{ fill: '#4b5563', fontSize: 9 }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fill: '#4b5563', fontSize: 9 }}
                tickLine={false}
                axisLine={false}
                domain={[min - padding, max + padding]}
                tickFormatter={(v: number) => v.toFixed(1)}
              />
              <Tooltip
                content={<CustomTooltip />}
                cursor={{ stroke: 'var(--border-light)', strokeWidth: 1 }}
              />
              <ReferenceLine y={0} stroke="#2d3748" strokeDasharray="3 3" />
              <Line
                type="monotone"
                dataKey="value"
                stroke={color}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: color, stroke: 'var(--bg-surface)', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}
