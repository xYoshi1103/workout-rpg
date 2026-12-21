import { motion } from 'framer-motion'

/** Fortschrittsring mit animiertem Fuellstand (0..1). */
export function Ring(props: {
  progress: number
  size?: number
  stroke?: number
  color?: string
  fontSize?: number
  children?: React.ReactNode
}) {
  const { progress, size = 132, stroke = 14, color = 'var(--lime)', fontSize } = props
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.max(0.01, Math.min(1, progress))) }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />
      </svg>
      <div className="ring-center" style={fontSize ? { fontSize } : undefined}>{props.children}</div>
    </div>
  )
}

export function FlameIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2c.6 3.2-1.4 4.7-3 6.5C7.3 10.4 6 12.2 6 14.5A6 6 0 0 0 18 15c0-2.3-1-3.8-2.2-5.2-.4 1.2-1.1 1.9-2 2.2C14.5 8.6 13.8 4.6 12 2z" />
    </svg>
  )
}
