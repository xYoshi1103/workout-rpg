import { motion } from 'framer-motion'
import type { Print } from '../game/fingerprint'

/** Farbe je Muskelgruppe. Feste Hex-Werte, damit das Bild auch als Datei exportiert gleich aussieht. */
export const GROUP_COLOR: Record<string, string> = {
  Brust: '#FF8A3D',
  Rücken: '#22D3EE',
  Schultern: '#A78BFA',
  Arme: '#FF4D7D',
  Beine: '#C6FF3D',
  Core: '#F2F4FF',
  Ausdauer: '#7DD3FC',
  Mobility: '#9AA3C7',
}

const polar = (cx: number, cy: number, r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const
}

function arc(cx: number, cy: number, r: number, from: number, sweep: number): string {
  const [x0, y0] = polar(cx, cy, r, from)
  const [x1, y1] = polar(cx, cy, r, from + sweep)
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r.toFixed(2)} ${r.toFixed(2)} 0 ${sweep > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
}

/**
 * Zeichnet einen Fingerabdruck als SVG-Gruppe (x, y = Mittelpunkt). Als Teil eines größeren Bildes
 * (Poster) nutzbar. Mit `animate` zeichnen sich die Bögen nacheinander ein.
 */
export function PrintGlyph(props: { print: Print; size: number; x?: number; y?: number; animate?: boolean }) {
  const { print, size, animate } = props
  const cx = props.x ?? size / 2
  const cy = props.y ?? size / 2
  const inner = size * 0.13
  const outer = size * 0.47
  const rings = Math.max(print.rings, 1)
  const step = Math.min((outer - inner) / rings, size * 0.11)
  return (
    <g transform={`rotate(${print.rotation} ${cx} ${cy})`}>
      <circle cx={cx} cy={cy} r={inner * 0.55} fill="none" stroke="#262C57" strokeWidth={Math.max(1, size * 0.012)} />
      {print.segments.map((s, i) => {
        const r = inner + (s.ring + 0.5) * step
        const color = GROUP_COLOR[s.group] ?? '#9AA3C7'
        const d = arc(cx, cy, r, s.start, s.sweep)
        const common = { d, fill: 'none', stroke: color, strokeWidth: Math.max(1, s.width * step * 0.78), strokeLinecap: 'round' as const }
        const [px, py] = polar(cx, cy, r, s.start + s.sweep)
        return (
          <g key={i}>
            {animate ? (
              <motion.path
                {...common}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.35 + 0.65 * s.effort }}
                transition={{ delay: s.ring * 0.18 + i * 0.03, duration: 0.7, ease: 'easeOut' }}
              />
            ) : (
              <path {...common} opacity={0.35 + 0.65 * s.effort} />
            )}
            {s.pr && <circle cx={px} cy={py} r={Math.max(1.2, step * 0.2)} fill="#FFFFFF" />}
          </g>
        )
      })}
    </g>
  )
}

/** Ein einzelner Fingerabdruck als eigenständiges Bild. */
export function PrintImage(props: { print: Print; size: number; animate?: boolean; label: string }) {
  return (
    <svg width={props.size} height={props.size} viewBox={`0 0 ${props.size} ${props.size}`} role="img" aria-label={props.label} style={{ display: 'block' }}>
      <PrintGlyph print={props.print} size={props.size} animate={props.animate} />
    </svg>
  )
}
