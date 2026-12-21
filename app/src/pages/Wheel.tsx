import { motion, useAnimationControls } from 'framer-motion'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SPIN_SOURCES, WHEEL } from '../config/engagement'
import { EMBLEMS, GEAR } from '../config/rewards'
import { db } from '../db/db'
import { spinWheelNow, useHero, useSpins } from '../db/engagement'
import type { Settings } from '../db/types'
import { talentEffects } from '../game/hero'
import { describeItem } from '../game/rewards'
import { missedSpins, type SegmentKind, type SpinResult } from '../game/wheel'
import { buzz } from '../lib/haptics'
import { playSound } from '../lib/sound'
import { Emblem } from '../ui/Emblem'

const COLORS: Record<SegmentKind, string> = { c: '#a78bfa', t: '#22d3ee', f: '#ff8a3d' }
const LABEL: Record<SegmentKind, string> = { c: 'Fund', t: 'Talent', f: 'Freeze' }
const N = WHEEL.segments.length
const STEP = 360 / N
const R = 150

const polar = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180
  return [R + r * Math.cos(a), R + r * Math.sin(a)] as const
}

function Segment({ i, kind }: { i: number; kind: SegmentKind }) {
  const [x1, y1] = polar(i * STEP, R - 4)
  const [x2, y2] = polar((i + 1) * STEP, R - 4)
  const [tx, ty] = polar((i + 0.5) * STEP, R * 0.68)
  return (
    <g>
      <path d={`M${R} ${R} L${x1} ${y1} A${R - 4} ${R - 4} 0 0 1 ${x2} ${y2} Z`} fill={COLORS[kind]} fillOpacity={0.88} stroke="#0b0d1a" strokeWidth="2" />
      <text x={tx} y={ty} fill="#0b0d1a" fontSize="14" fontWeight="700" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${(i + 0.5) * STEP} ${tx} ${ty})`}>
        {LABEL[kind]}
      </text>
    </g>
  )
}

function prizeInfo(prize: string): { title: string; text: string; path?: string } {
  if (prize === 'talent') return { title: 'Talentpunkt', text: 'Gib ihn im Helden-Bereich aus.' }
  if (prize === 'freeze') return { title: 'Gratis-Freeze', text: 'Fängt eine verpasste Einheit ab.' }
  const d = describeItem(prize)
  const id = prize.split(':')[1]
  const path = prize.startsWith('gear:') ? GEAR.find((g) => g.id === id)?.path : prize.startsWith('emblem:') ? EMBLEMS.find((e) => e.id === id)?.path : undefined
  return { title: d.name, text: d.kind, path }
}

export function WheelPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const spins = useSpins()
  const hero = useHero()
  const controls = useAnimationControls()
  const turned = useRef(0)
  const [busy, setBusy] = useState(false)
  const [win, setWin] = useState<SpinResult | null>(null)

  const open = spins?.open ?? 0
  const pity = talentEffects(hero?.talents ?? new Set()).pity
  const missed = missedSpins([...(spins?.spun ?? [])].reverse().map((x) => x.prize ?? 'talent'))
  const untilSure = Math.max(1, pity - missed)

  const spin = async () => {
    if (busy || open < 1) return
    setBusy(true)
    setWin(null)
    const out = await spinWheelNow(db)
    if (!out) {
      setBusy(false)
      return
    }
    const quick = s.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // Das Feld steht oben unter dem Zeiger: Mitte des Feldes auf 0 Grad
    const target = Math.ceil(turned.current / 360) * 360 + (quick ? 0 : 360 * 4) + 360 - (out.result.segment + 0.5) * STEP
    turned.current = target
    if (!quick) buzz(s.haptics, [30, 60, 30])
    await controls.start({ rotate: target, transition: { duration: quick ? 0.3 : 4.2, ease: [0.12, 0.7, 0.1, 1] } })
    setWin(out.result)
    buzz(s.haptics, [40, 40, 90])
    playSound(s.sound, out.result.kind === 'c' ? 'record' : 'set')
    setBusy(false)
  }

  const prize = win ? prizeInfo(win.prize) : null

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Belohnung</div>
          <h1>Glücksrad</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>

      <section className="card wheel-card">
        <div className="wheel-stage">
          <div className="wheel-pointer" aria-hidden="true" />
          <motion.svg viewBox={`0 0 ${R * 2} ${R * 2}`} className="wheel" animate={controls} aria-label="Glücksrad" role="img">
            <circle cx={R} cy={R} r={R - 1} fill="#151933" stroke="#262c57" strokeWidth="2" />
            {WHEEL.segments.map((k, i) => <Segment key={i} i={i} kind={k} />)}
            <circle cx={R} cy={R} r="20" fill="#0b0d1a" stroke="#262c57" strokeWidth="3" />
          </motion.svg>
        </div>
        <button className="btn-primary" disabled={busy || open < 1} onClick={() => void spin()}>
          {busy ? 'Es dreht sich …' : open > 0 ? `Drehen · ${open} ${open === 1 ? 'Dreh' : 'Drehs'} übrig` : 'Kein Dreh übrig'}
        </button>
        <p className="muted" style={{ margin: 0, fontSize: 14, textAlign: 'center' }}>
          Das Rad zahlt immer etwas aus. Spätestens der {pity}. Dreh in Folge ohne Fund bringt garantiert ein Sammelstück
          {open > 0 && untilSure > 1 ? ` (in ${untilSure} Drehs)` : open > 0 ? ' (jetzt!)' : ''}.
        </p>
      </section>

      {prize && (
        <motion.section className="card win-card" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} role="status">
          <div className="eyebrow">{win?.kind === 'c' ? 'Seltener Fund!' : 'Gewonnen'}</div>
          {prize.path && <Emblem path={prize.path} size={44} color="var(--violet)" />}
          <h2 style={{ margin: 0 }}>{prize.title}</h2>
          <span className="muted">{prize.text}</span>
          {win?.prize === 'talent' && <button className="btn-ghost" onClick={() => nav('/held')}>Zum Helden</button>}
          {win && win.kind === 'c' && win.prize.startsWith('gear:') && <button className="btn-ghost" onClick={() => nav('/held')}>Beim Helden ansehen</button>}
          {win && win.kind === 'c' && !win.prize.startsWith('gear:') && <button className="btn-ghost" onClick={() => nav('/belohnungen')}>In den Belohnungen ansehen</button>}
        </motion.section>
      )}

      <section className="section">
        <h2>Drehs verdienen</h2>
        <div className="card" style={{ display: 'grid', gap: 8 }}>
          <span>Je geplantes Workout: <strong>1 Dreh</strong></span>
          <span>Wochenlast (Mini-Boss) besiegt: <strong>1 Dreh</strong></span>
          <span>Jede Ziel-Etappe: <strong>1 Dreh</strong></span>
          <span>Jede neue Region der Reise: <strong>1 Dreh</strong></span>
          <span className="muted" style={{ fontSize: 13 }}>
            Extra-Training bringt keinen Dreh. Das Rad gibt nie XP, nur Sammelstücke, Freezes und Talentpunkte.
          </span>
        </div>
      </section>

      {(spins?.spun.length ?? 0) > 0 && (
        <section className="section">
          <h2>Zuletzt gedreht</h2>
          <div className="card" style={{ display: 'grid', gap: 8 }}>
            {spins!.spun.slice(0, 8).map((x) => (
              <div key={x.id} className="card-row">
                <span>{prizeInfo(x.prize ?? 'talent').title}</span>
                <span className="muted" style={{ fontSize: 12 }}>{SPIN_SOURCES[x.source]}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
