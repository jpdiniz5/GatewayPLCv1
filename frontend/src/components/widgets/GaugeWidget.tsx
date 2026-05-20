import React from 'react'

interface GaugeWidgetProps {
  title: string
  value: number
  min?: number
  max?: number
  unit?: string
  color?: string
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle)
  const end = polarToCartesian(cx, cy, r, startAngle)
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1'
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`
}

export function GaugeWidget({
  title,
  value,
  min = 0,
  max = 100,
  unit = '',
  color,
}: GaugeWidgetProps) {
  const safeValue = Math.min(Math.max(value ?? 0, min), max)
  const percentage = max === min ? 0 : (safeValue - min) / (max - min)

  // Arc spans from -135 to +135 degrees (270 total)
  const startAngle = -135
  const endAngle = 135
  const arcSpan = endAngle - startAngle
  const valueAngle = startAngle + percentage * arcSpan

  const cx = 100
  const cy = 100
  const r = 72

  // Needle pivot
  const needleLength = 60
  const needleAngleRad = ((valueAngle - 90) * Math.PI) / 180
  const needleTipX = cx + needleLength * Math.cos(needleAngleRad)
  const needleTipY = cy + needleLength * Math.sin(needleAngleRad)

  // Color based on percentage
  const activeColor =
    color ||
    (percentage > 0.9 ? '#ef4444' : percentage > 0.7 ? '#f59e0b' : '#10b981')

  // Ticks
  const ticks: React.ReactNode[] = []
  const numTicks = 9
  for (let i = 0; i <= numTicks; i++) {
    const angle = startAngle + (i / numTicks) * arcSpan
    const isMain = i % 2 === 0
    const innerR = isMain ? r - 12 : r - 8
    const outerR = r - 2
    const start = polarToCartesian(cx, cy, outerR, angle)
    const end = polarToCartesian(cx, cy, innerR, angle)
    ticks.push(
      <line
        key={i}
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        stroke="#4b5563"
        strokeWidth={isMain ? 2 : 1}
      />
    )
  }

  const displayValue =
    typeof value === 'number' ? (value % 1 === 0 ? value.toString() : value.toFixed(2)) : '--'

  return (
    <div
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        borderRadius: '8px',
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
      }}
    >
      <div
        style={{
          fontSize: '12px',
          fontWeight: 600,
          color: 'var(--text-secondary)',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          marginBottom: '4px',
          textAlign: 'center',
        }}
      >
        {title}
      </div>

      <svg width="200" height="160" viewBox="0 0 200 180">
        {/* Outer decorative ring */}
        <circle cx={cx} cy={cy} r={r + 8} fill="none" stroke="#1e293b" strokeWidth="3" />

        {/* Background arc */}
        <path
          d={describeArc(cx, cy, r, startAngle, endAngle)}
          fill="none"
          stroke="#1e293b"
          strokeWidth="10"
          strokeLinecap="round"
        />

        {/* Value arc */}
        {percentage > 0 && (
          <path
            d={describeArc(cx, cy, r, startAngle, valueAngle)}
            fill="none"
            stroke={activeColor}
            strokeWidth="10"
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 4px ${activeColor}60)` }}
          />
        )}

        {/* Ticks */}
        {ticks}

        {/* Needle base circle */}
        <circle cx={cx} cy={cy} r="6" fill="#374151" stroke="#4b5563" strokeWidth="1.5" />

        {/* Needle */}
        <line
          x1={cx}
          y1={cy}
          x2={needleTipX}
          y2={needleTipY}
          stroke={activeColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 3px ${activeColor})` }}
        />

        {/* Center dot */}
        <circle cx={cx} cy={cy} r="3" fill={activeColor} />

        {/* Value text */}
        <text
          x={cx}
          y={cy + 28}
          textAnchor="middle"
          fill="var(--text-primary)"
          fontSize="20"
          fontWeight="700"
          fontFamily="Inter, system-ui"
        >
          {displayValue}
        </text>
        <text
          x={cx}
          y={cy + 44}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="11"
          fontFamily="Inter, system-ui"
        >
          {unit}
        </text>

        {/* Min label */}
        <text
          x={polarToCartesian(cx, cy, r + 16, startAngle).x}
          y={polarToCartesian(cx, cy, r + 16, startAngle).y + 4}
          textAnchor="middle"
          fill="#4b5563"
          fontSize="9"
          fontFamily="Inter, system-ui"
        >
          {min}
        </text>

        {/* Max label */}
        <text
          x={polarToCartesian(cx, cy, r + 16, endAngle).x}
          y={polarToCartesian(cx, cy, r + 16, endAngle).y + 4}
          textAnchor="middle"
          fill="#4b5563"
          fontSize="9"
          fontFamily="Inter, system-ui"
        >
          {max}
        </text>
      </svg>
    </div>
  )
}
