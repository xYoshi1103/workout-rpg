import { useId, useState, type PointerEvent } from 'react'
import type { Settings } from '../db/types'
import { axis, type Lift } from '../game/lifts'
import { fmt } from '../lib/format'
import { longDay, setWords, shortDay, shownValue, unitText, valueText } from '../lib/liftText'

const W = 360, H = 232, L = 36, R = 12, T = 14, B = 26
const MONTH = 28 * 86400000

/** Verlauf einer Übung: Bestwert, Kurve zum Antippen und die letzten Trainings */
export function LiftHistory({ lift, name, settings: s }: { lift: Lift; name: string; settings: Settings }) {
  const [month, setMonth] = useState(false)
  const [picked, setPicked] = useState<number | null>(null)
  const gid = useId()
  const from = lift.lastAt - MONTH
  const longer = lift.days[0].at < from
  const days = month && longer ? lift.days.filter((d) => d.at >= from) : lift.days
  const sel = Math.max(0, days.findIndex((d) => d.workoutId === picked) >= 0 ? days.findIndex((d) => d.workoutId === picked) : days.length - 1)
  const at = days[sel]

  const values = days.map((d) => shownValue(lift.unit, d.value, s))
  const ticks = axis(values, lift.unit !== 'km')
  const lo = ticks[0], hi = ticks[ticks.length - 1]
  const t0 = days[0].at, span = days[days.length - 1].at - t0
  const x = (t: number) => (span ? L + 8 + ((t - t0) / span) * (W - L - R - 14) : (L + W - R) / 2)
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const dots = days.map((d, k) => ({ x: x(d.at), y: y(values[k]) }))
  const line = `M${dots.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`

  const choose = (k: number) => setPicked(days[Math.max(0, Math.min(days.length - 1, k))].workoutId)
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    choose(dots.reduce((b, p, k) => (Math.abs(p.x - px) < Math.abs(dots[b].x - px) ? k : b), 0))
  }

  return (
    <>
      <div className="lh-top">
        <div><span className="muted">Dein Bestes</span><b className="num">{fmt(shownValue(lift.unit, lift.best.value, s))} <small>{unitText(lift.unit, s)}</small></b></div>
        {lift.bestGain > 0 && <span className="lh-gain num">+{valueText(lift.unit, lift.bestGain, s)} seit Start</span>}
      </div>
      <svg
        className="lh-chart" viewBox={`0 0 ${W} ${H}`} role="slider" tabIndex={0}
        aria-label={`Verlauf ${name}`} aria-valuemin={1} aria-valuemax={days.length} aria-valuenow={sel + 1} aria-valuetext={`${longDay(at.at)}, ${setWords(at.set, s)}`}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); point(e) }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) point(e) }}
        onKeyDown={(e) => {
          const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
          if (d) { e.preventDefault(); choose(sel + d) }
        }}
      >
        <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--lime)" stopOpacity="0.28" /><stop offset="1" stopColor="var(--lime)" stopOpacity="0" /></linearGradient></defs>
        {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="lh-grid" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{fmt(v)}</text></g>)}
        {days.length > 1 && <path d={`${line}L${dots[dots.length - 1].x} ${H - B}L${dots[0].x} ${H - B}Z`} fill={`url(#${gid})`} />}
        <line x1={dots[sel].x} x2={dots[sel].x} y1={T} y2={H - B} className="lh-mark" />
        <path d={line} className="lh-line" />
        {dots.map((p, k) => k !== sel && <circle key={k} cx={p.x} cy={p.y} r={days[k].record ? 5 : 3.5} className={days[k].record ? 'rec' : ''} />)}
        <circle cx={dots[sel].x} cy={dots[sel].y} r="9" className="ring" />
        <circle cx={dots[sel].x} cy={dots[sel].y} r="5.5" className={at.record ? 'rec' : ''} />
        <text x={days.length > 1 ? L : W / 2 + 12} y={H - 5} textAnchor={days.length > 1 ? 'start' : 'middle'}>{shortDay(t0)}</text>
        {days.length > 1 && <text x={W - R} y={H - 5} textAnchor="end">{shortDay(days[days.length - 1].at)}</text>}
      </svg>
      {lift.days.some((d) => d.record) && <div className="lh-key"><span><i />Training</span><span><i className="rec" />Neuer Rekord</span></div>}
      <div className="lh-pick" aria-live="polite">
        <strong className="num">{setWords(at.set, s)}</strong>
        <span>{longDay(at.at)}{at.record && <em> · Neuer Rekord</em>}</span>
      </div>
      {longer && (
        <div className="seg" role="group" aria-label="Zeitraum">
          <button type="button" aria-pressed={month} onClick={() => setMonth(true)}>4 Wochen</button>
          <button type="button" aria-pressed={!month} onClick={() => setMonth(false)}>Alles</button>
        </div>
      )}
      <section>
        <h3>Letzte Trainings</h3>
        <div className="lh-list">
          {lift.days.slice(-5).reverse().map((d) => <div key={d.workoutId}><span className="muted">{longDay(d.at)}</span><span className="num">{setWords(d.set, s)}</span></div>)}
        </div>
      </section>
    </>
  )
}
