import { useId, useState, type PointerEvent } from 'react'
import type { Settings } from '../db/types'
import { trend, type BodyKind, type BodyPoint } from '../game/body'
import { axis } from '../game/lifts'
import { bodyExact, bodyShown, bodyText } from '../lib/bodyText'
import { dateOfDay } from '../lib/date'
import { fmt } from '../lib/format'
import { longDay, shortDay } from '../lib/liftText'

const W = 360, H = 216, L = 38, R = 12, T = 14, B = 26

/** Ruhige Kurve: die Linie ist der Trend, die Punkte sind die einzelnen Messungen */
export function BodyChart({ kind, points, settings: s, label }: { kind: BodyKind; points: BodyPoint[]; settings: Settings; label: string }) {
  const [picked, setPicked] = useState<number | null>(null)
  const gid = useId()
  const line = trend(points).map((v) => bodyExact(kind, v, s))
  const values = points.map((p) => bodyShown(kind, p.value, s))
  const found = points.findIndex((p) => p.day === picked)
  const sel = found >= 0 ? found : points.length - 1
  const ticks = axis([...values, ...line], false)
  const lo = ticks[0], hi = ticks[ticks.length - 1]
  const d0 = points[0].day, span = points[points.length - 1].day - d0
  const x = (d: number) => (span ? L + 8 + ((d - d0) / span) * (W - L - R - 14) : (L + W - R) / 2)
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const path = `M${points.map((p, k) => `${x(p.day).toFixed(1)} ${y(line[k]).toFixed(1)}`).join('L')}`
  const at = (d: number) => dateOfDay(d).getTime()

  const choose = (k: number) => setPicked(points[Math.max(0, Math.min(points.length - 1, k))].day)
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    choose(points.reduce((b, p, k) => (Math.abs(x(p.day) - px) < Math.abs(x(points[b].day) - px) ? k : b), 0))
  }

  return (
    <>
      <svg
        className="lh-chart body-chart" viewBox={`0 0 ${W} ${H}`} role="slider" tabIndex={0}
        aria-label={`Verlauf ${label}`} aria-valuemin={1} aria-valuemax={points.length} aria-valuenow={sel + 1} aria-valuetext={`${longDay(at(points[sel].day))}, ${bodyText(kind, points[sel].value, s)}`}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); point(e) }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) point(e) }}
        onKeyDown={(e) => {
          const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
          if (d) { e.preventDefault(); choose(sel + d) }
        }}
      >
        <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--cyan)" stopOpacity="0.24" /><stop offset="1" stopColor="var(--cyan)" stopOpacity="0" /></linearGradient></defs>
        {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="lh-grid" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{fmt(v)}</text></g>)}
        {points.length > 1 && <path d={`${path}L${x(points[points.length - 1].day)} ${H - B}L${x(d0)} ${H - B}Z`} fill={`url(#${gid})`} />}
        <line x1={x(points[sel].day)} x2={x(points[sel].day)} y1={T} y2={H - B} className="lh-mark" />
        <path d={path} className="lh-line" />
        {points.map((p, k) => k !== sel && <circle key={p.day} cx={x(p.day)} cy={y(values[k])} r="3" className="dot" />)}
        <circle cx={x(points[sel].day)} cy={y(values[sel])} r="8.5" className="ring" />
        <circle cx={x(points[sel].day)} cy={y(values[sel])} r="5" />
        <text x={points.length > 1 ? L : (L + W - R) / 2} y={H - 5} textAnchor={points.length > 1 ? 'start' : 'middle'}>{shortDay(at(d0))}</text>
        {points.length > 1 && <text x={W - R} y={H - 5} textAnchor="end">{shortDay(at(points[points.length - 1].day))}</text>}
      </svg>
      <p className="body-pick" aria-live="polite"><strong className="num">{bodyText(kind, points[sel].value, s)}</strong><span>{longDay(at(points[sel].day))}</span></p>
    </>
  )
}
