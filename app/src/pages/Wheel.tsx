import { animate, motion, useAnimationControls, useMotionValue } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SPIN_SOURCES, WHEEL } from '../config/engagement'
import { EMBLEMS } from '../config/rewards'
import { db } from '../db/db'
import { keepSpin, rerollSpin, rollSpin, useHero, useSpins } from '../db/engagement'
import type { Settings } from '../db/types'
import { talentEffects } from '../game/hero'
import { describeItem } from '../game/rewards'
import { missedSpins, type SegmentKind, type SpinResult } from '../game/wheel'
import { buzz } from '../lib/haptics'
import { playSound } from '../lib/sound'
import { Emblem } from '../ui/Emblem'

const N = WHEEL.segments.length
const STEP = 360 / N
const C = 170
const SEG_R = 144
const BULBS = 24

/** Farben je Art: hell innen, satt außen */
const TONE: Record<SegmentKind, { inner: string; outer: string; glow: string }> = {
  c: { inner: '#d8ccff', outer: '#7c3aed', glow: '#a78bfa' },
  t: { inner: '#a5f3fc', outer: '#0e7490', glow: '#22d3ee' },
  f: { inner: '#fed7aa', outer: '#c2410c', glow: '#ff8a3d' },
}
const NAME: Record<SegmentKind, string> = { c: 'Fund', t: 'Talentpunkt', f: 'Freeze' }
/** Symbole im 24er-Raster, in der Mitte des Feldes */
const ICON: Record<SegmentKind, string> = {
  c: 'M7 4h10l4 6-9 11L3 10zM3 10h18M9 10l3 11 3-11',
  t: 'M12 3l2.7 6 6.3.6-4.8 4.2 1.5 6.4L12 16.8l-5.7 3.4 1.5-6.4L3 9.6 9.3 9z',
  f: 'M12 3v18M4 7.500l16 9M20 7.500l-16 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500',
}

const polar = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const
}

function Segment({ i, kind }: { i: number; kind: SegmentKind }) {
  const [x1, y1] = polar(i * STEP, SEG_R)
  const [x2, y2] = polar((i + 1) * STEP, SEG_R)
  const [tx, ty] = polar((i + 0.5) * STEP, SEG_R * 0.66)
  return (
    <g>
      <path d={`M${C} ${C} L${x1} ${y1} A${SEG_R} ${SEG_R} 0 0 1 ${x2} ${y2} Z`} fill={`url(#tone-${kind})`} />
      {i % 2 === 1 && <path d={`M${C} ${C} L${x1} ${y1} A${SEG_R} ${SEG_R} 0 0 1 ${x2} ${y2} Z`} fill="#000" fillOpacity="0.12" />}
      <path d={`M${C} ${C} L${x1} ${y1}`} stroke="#ffe9a8" strokeOpacity="0.7" strokeWidth="1.5" />
      <g transform={`translate(${tx} ${ty}) rotate(${(i + 0.5) * STEP}) translate(-17 -17) scale(1.42)`}>
        <path d={ICON[kind]} fill="none" stroke="#0b0d1a" strokeOpacity="0.8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </g>
  )
}

function prizeInfo(prize: string): { title: string; text: string; path?: string } {
  if (prize === 'talent') return { title: 'Talentpunkt', text: 'Gib ihn bei den Talenten aus.', path: ICON.t }
  if (prize === 'freeze') return { title: 'Gratis-Freeze', text: 'Fängt eine verpasste Einheit ab.', path: ICON.f }
  const d = describeItem(prize)
  const id = prize.split(':')[1]
  const path = prize.startsWith('emblem:') ? EMBLEMS.find((e) => e.id === id)?.path : undefined
  return { title: d.name, text: d.kind, path: path ?? ICON.c }
}

/** Funken, die beim Gewinn vom Rad wegfliegen. */
function Burst({ color }: { color: string }) {
  return (
    <div className="wheel-burst" aria-hidden="true">
      {Array.from({ length: 22 }, (_, k) => {
        const a = (k / 22) * Math.PI * 2
        const d = 120 + (k % 3) * 38
        return (
          <motion.span
            key={k}
            style={{ background: k % 2 ? color : '#ffe9a8' }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, scale: 0.3 }}
            transition={{ duration: 0.9 + (k % 4) * 0.12, ease: 'easeOut' }}
          />
        )
      })}
    </div>
  )
}

export function WheelPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const spins = useSpins()
  const hero = useHero()
  const rot = useMotionValue(0)
  const pointer = useAnimationControls()
  const lastSeg = useRef(-1)
  const [busy, setBusy] = useState(false)
  /** Endgültiges Ergebnis */
  const [win, setWin] = useState<SpinResult | null>(null)
  /** Erster Wurf, über den noch entschieden wird */
  const [decide, setDecide] = useState<{ spinId: string; result: SpinResult } | null>(null)
  const [burst, setBurst] = useState(0)
  const restored = useRef(false)

  const open = spins?.open ?? 0
  const pity = talentEffects(hero?.talents ?? new Set()).pity
  const missed = missedSpins([...(spins?.spun ?? [])].reverse().map((x) => x.prize ?? 'talent'))
  const untilSure = Math.max(1, pity - missed)

  // Wer mit einem offenen ersten Wurf zurückkommt, muss sich entscheiden. Neu würfeln geht so nicht.
  const pend = spins?.pending
  useEffect(() => {
    if (spins === undefined || restored.current) return
    restored.current = true // nur beim Öffnen der Seite prüfen, nie während eines Drehs
    if (!pend?.rolled) return
    rot.set(360 - (pend.rolled.segment + 0.5) * STEP)
    setDecide({ spinId: pend.id, result: pend.rolled })
  }, [spins, pend, rot])

  const runTo = async (segment: number) => {
    const quick = s.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const from = rot.get()
    // Mitte des Gewinnfeldes landet unter dem Zeiger (oben, 0 Grad)
    const target = Math.ceil(from / 360) * 360 + (quick ? 0 : 360 * 5) + 360 - (segment + 0.5) * STEP
    lastSeg.current = -1
    if (!quick) buzz(s.haptics, [30, 60, 30])
    await animate(rot, target, {
      duration: quick ? 0.3 : 5,
      ease: [0.1, 0.65, 0.08, 1],
      onUpdate: (v) => {
        // Jedes Feld, das am Zeiger vorbeiläuft, lässt ihn kurz ausschlagen
        const seg = Math.floor((((-v % 360) + 360) % 360) / STEP)
        if (seg !== lastSeg.current) {
          if (lastSeg.current !== -1 && !quick) {
            void pointer.start({ rotate: [0, -18, 0], transition: { duration: 0.14 } })
            buzz(s.haptics, 6)
          }
          lastSeg.current = seg
        }
      },
    })
  }

  const celebrate = (r: SpinResult) => {
    setWin(r)
    setBurst((b) => b + 1)
    buzz(s.haptics, [40, 40, 90])
    playSound(s.sound, r.kind === 'c' ? 'record' : 'set')
  }

  const spin = async () => {
    if (busy || decide || open < 1) return
    setBusy(true)
    setWin(null)
    const out = await rollSpin(db)
    if (!out) {
      setBusy(false)
      return
    }
    await runTo(out.result.segment)
    setDecide({ spinId: out.spinId, result: out.result })
    buzz(s.haptics, [20, 30, 20])
    setBusy(false)
  }

  const keep = async () => {
    if (!decide || busy) return
    setBusy(true)
    const r = await keepSpin(db, decide.spinId)
    setDecide(null)
    if (r) celebrate(r)
    setBusy(false)
  }

  const again = async () => {
    if (!decide || busy) return
    setBusy(true)
    const id = decide.spinId
    setDecide(null)
    const r = await rerollSpin(db, id)
    if (r) {
      await runTo(r.segment)
      celebrate(r)
    }
    setBusy(false)
  }

  const shown = decide?.result ?? win
  const prize = shown ? prizeInfo(shown.prize) : null
  const tone = shown ? TONE[shown.kind] : null

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow" style={spins?.next?.source === 'milestone' ? { color: 'var(--orange)' } : undefined}>
            {spins?.next?.source === 'milestone' ? 'Jackpot-Dreh' : 'Belohnung'}
          </div>
          <h1>Glücksrad</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>

      <section className={`wheel-card ${busy ? 'spinning' : ''} ${open > 0 && !busy ? 'ready' : ''}`}>
        <div className="wheel-glow" aria-hidden="true" style={tone && !busy ? { background: `radial-gradient(circle, ${tone.glow}66, transparent 65%)` } : undefined} />
        <div className="wheel-stage">
          <motion.div className="wheel-pointer" animate={pointer} aria-hidden="true">
            <svg viewBox="0 0 36 46" width="36" height="46">
              <defs>
                <linearGradient id="pin" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#fff3c4" />
                  <stop offset="0.5" stopColor="#f5b63a" />
                  <stop offset="1" stopColor="#a8670b" />
                </linearGradient>
              </defs>
              <path d="M18 45 4 19a15 15 0 1 1 28 0z" fill="url(#pin)" stroke="#6b4206" strokeWidth="1.5" />
              <circle cx="18" cy="16" r="6" fill="#0b0d1a" stroke="#ffe9a8" strokeWidth="1.5" />
            </svg>
          </motion.div>

          <motion.svg viewBox={`0 0 ${C * 2} ${C * 2}`} className="wheel" style={{ rotate: rot }} role="img" aria-label="Glücksrad mit Feldern Fund, Talentpunkt und Freeze">
            <defs>
              {(Object.keys(TONE) as SegmentKind[]).map((k) => (
                <radialGradient key={k} id={`tone-${k}`} gradientUnits="userSpaceOnUse" cx={C} cy={C} r={SEG_R}>
                  <stop offset="0.12" stopColor={TONE[k].inner} />
                  <stop offset="1" stopColor={TONE[k].outer} />
                </radialGradient>
              ))}
              <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fff3c4" />
                <stop offset="0.35" stopColor="#e9a82e" />
                <stop offset="0.7" stopColor="#fbd678" />
                <stop offset="1" stopColor="#9a5d0a" />
              </linearGradient>
              <radialGradient id="hub" cx="0.35" cy="0.3" r="0.9">
                <stop offset="0" stopColor="#fff3c4" />
                <stop offset="0.5" stopColor="#e9a82e" />
                <stop offset="1" stopColor="#7a4707" />
              </radialGradient>
            </defs>
            <circle cx={C} cy={C} r="160" fill="#0b0d1a" />
            <circle cx={C} cy={C} r="159" fill="none" stroke="url(#rim)" strokeWidth="22" />
            <circle cx={C} cy={C} r="148" fill="none" stroke="#6b4206" strokeWidth="1.5" />
            {WHEEL.segments.map((k, i) => <Segment key={i} i={i} kind={k} />)}
            <circle cx={C} cy={C} r={SEG_R} fill="none" stroke="#ffe9a8" strokeOpacity="0.55" strokeWidth="2" />
            {Array.from({ length: BULBS }, (_, b) => {
              const [x, y] = polar((b / BULBS) * 360, 159)
              return <circle key={b} cx={x} cy={y} r="3.6" className={b % 2 ? 'bulb odd' : 'bulb'} />
            })}
            <circle cx={C} cy={C} r="26" fill="url(#hub)" stroke="#6b4206" strokeWidth="2" />
            <circle cx={C} cy={C} r="17" fill="#0b0d1a" stroke="#ffe9a8" strokeOpacity="0.7" strokeWidth="1.5" />
            <path d="M170 160l3 7 7 .8-5.200 4.800 1.500 7L170 176l-6.300 3.600 1.500-7-5.200-4.800 7-.8z" fill="#fbd678" transform="translate(0 -2)" />
          </motion.svg>
          <div className="wheel-gloss" aria-hidden="true" />
          {burst > 0 && tone && <Burst key={burst} color={tone.glow} />}
        </div>

        <button className="btn-primary wheel-btn" disabled={busy || !!decide || open < 1} onClick={() => void spin()}>
          {busy ? 'Es dreht sich …' : decide ? 'Entscheide dich unten' : open > 0 ? `Drehen · ${open} ${open === 1 ? 'Dreh' : 'Drehs'} übrig` : 'Kein Dreh übrig'}
        </button>
        <p className="muted" style={{ margin: 0, fontSize: 14, textAlign: 'center' }}>
          Das Rad zahlt immer etwas aus. Spätestens der {pity}. Dreh ohne Fund bringt garantiert ein Sammelstück
          {open > 0 && untilSure > 1 ? ` (in ${untilSure} Drehs)` : open > 0 ? ' (jetzt!)' : ''}.
        </p>
      </section>

      {prize && tone && shown && (
        <motion.section
          key={decide ? 'decide' : 'win'}
          className="win-card"
          style={{ '--win': tone.glow } as React.CSSProperties}
          initial={{ scale: 0.85, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          role="status"
        >
          <div className="eyebrow" style={{ color: tone.glow }}>
            {decide ? 'Dein Wurf' : shown.kind === 'c' ? 'Seltener Fund!' : NAME[shown.kind]}
          </div>
          <div className="win-icon"><Emblem path={prize.path ?? ICON.c} size={52} color={tone.glow} /></div>
          <h2 style={{ margin: 0 }}>{prize.title}</h2>
          <span className="muted">{prize.text}</span>
          {decide ? (
            <>
              <p className="muted" style={{ margin: '4px 0 0', fontSize: 14 }}>
                Behalten oder noch einmal drehen? Beim zweiten Wurf verfällt dieser Gewinn, und der neue gilt auf jeden Fall.
              </p>
              <div className="decide">
                <button className="btn-primary" disabled={busy} onClick={() => void keep()}>Behalten</button>
                <button className="btn-ghost" disabled={busy} onClick={() => void again()}>Nochmal drehen</button>
              </div>
            </>
          ) : (
            <>
              {shown.prize === 'talent' && <button className="btn-ghost" onClick={() => nav('/held')}>Zu den Talenten</button>}
              {shown.kind === 'c' && <button className="btn-ghost" onClick={() => nav('/belohnungen')}>In der Sammlung ansehen</button>}
            </>
          )}
        </motion.section>
      )}

      <section className="section">
        <h2>Drehs verdienen</h2>
        <div className="card" style={{ display: 'grid', gap: 8 }}>
          <span>Je geplantes Workout: <strong>1 Dreh</strong></span>
          <span>Level 25, 50, 75 und 100: <strong>Jackpot-Dreh</strong> mit garantiertem Sammelstück, dazu eine Goldtruhe</span>
          <span>Wochenlast (Mini-Boss) besiegt: <strong>1 Dreh</strong></span>
          <span>Jede Ziel-Etappe: <strong>1 Dreh</strong></span>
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
