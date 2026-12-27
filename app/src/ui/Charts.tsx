import { motion } from 'framer-motion'
import { useId } from 'react'

const W = 320
const H = 150
const PAD = { l: 8, r: 8, t: 14, b: 22 }

interface BarDatum {
  label: string
  value: number
  highlight?: boolean
}

/** Säulendiagramm. `summary` beschreibt den Inhalt für Screenreader. */
export function BarChart(props: { data: BarDatum[]; color: string; summary: string; format: (v: number) => string }) {
  const { data, color, format } = props
  const max = Math.max(1, ...data.map((d) => d.value))
  const slot = (W - PAD.l - PAD.r) / Math.max(1, data.length)
  const bw = Math.min(26, slot * 0.66)
  const base = H - PAD.b
  // Der Höchstwert bekommt nur eine Zahl, wenn sie nicht mit der letzten zusammenstößt
  const best = data.findIndex((d) => d.value === max)
  const labelBest = (data.length - 1 - best) * slot >= 90
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={props.summary} className="chart">
      <line x1={PAD.l} x2={W - PAD.r} y1={base} y2={base} stroke="var(--line)" />
      {data.map((d, i) => {
        const h = (d.value / max) * (base - PAD.t)
        const x = PAD.l + slot * i + (slot - bw) / 2
        return (
          <g key={i}>
            <motion.rect
              x={x}
              width={bw}
              rx={4}
              fill={color}
              opacity={d.highlight ? 1 : 0.7}
              initial={{ y: base, height: 0 }}
              animate={{ y: base - h, height: h }}
              transition={{ duration: 0.5, delay: i * 0.025 }}
            />
            {(i === 0 || i === data.length - 1 || data.length <= 8) && (
              <text x={x + bw / 2} y={H - 6} textAnchor="middle" className="chart-label">{d.label}</text>
            )}
            {d.value > 0 && (i === data.length - 1 || (i === best && labelBest)) && (
              <text x={i === data.length - 1 && data.length > 4 ? W - 2 : x + bw / 2} y={base - h - 4} textAnchor={i === data.length - 1 && data.length > 4 ? 'end' : 'middle'} className="chart-value">{format(d.value)}</text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

interface PointDatum {
  label: string
  value: number
  pr?: boolean
}

/** Liniendiagramm mit Rekord-Markierungen. */
export function LineChart(props: { data: PointDatum[]; color: string; summary: string; format: (v: number) => string }) {
  const { data, color, format } = props
  const gid = useId()
  if (data.length === 0) return null
  const values = data.map((d) => d.value)
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const span = hi - lo || Math.max(1, hi * 0.1)
  const min = lo - span * 0.15
  const range = hi + span * 0.15 - min
  const x = (i: number) => PAD.l + 10 + (data.length === 1 ? (W - PAD.l - PAD.r - 20) / 2 : (i * (W - PAD.l - PAD.r - 20)) / (data.length - 1))
  const y = (v: number) => PAD.t + (1 - (v - min) / range) * (H - PAD.t - PAD.b)
  const line = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(d.value).toFixed(1)}`).join('')
  const area = `${line}L${x(data.length - 1).toFixed(1)} ${H - PAD.b}L${x(0).toFixed(1)} ${H - PAD.b}Z`
  const maxAt = values.indexOf(hi)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={props.summary} className="chart">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="var(--line)" />
      {data.length > 1 && <path d={area} fill={`url(#${gid})`} />}
      <motion.path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={2.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      />
      {data.map((d, i) => (
        <circle key={i} cx={x(i)} cy={y(d.value)} r={d.pr ? 5 : 3} fill={d.pr ? 'var(--orange)' : color} stroke="var(--bg)" strokeWidth={1.5} />
      ))}
      <text x={x(maxAt)} y={y(hi) - 9} textAnchor="middle" className="chart-value">{format(hi)}</text>
      <text x={x(0)} y={H - 6} textAnchor="start" className="chart-label">{data[0].label}</text>
      {data.length > 1 && <text x={x(data.length - 1)} y={H - 6} textAnchor="end" className="chart-label">{data[data.length - 1].label}</text>}
    </svg>
  )
}
