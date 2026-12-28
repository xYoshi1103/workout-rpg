import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { CARD_PRESTIGE, MASTERY, MASTERY_TIERS } from '../config/engagement'
import { getExercise } from '../config/exercises'
import { db } from '../db/db'
import { prestigeCard, useMastery, useShines } from '../db/engagement'
import type { Figure, Settings, SetRecord } from '../db/types'
import { bestSet, canPrestige, levelPoints, rankIndex, rankUps, type Mastery } from '../game/mastery'
import { saveRanks, seenRanks } from '../lib/cardSeen'
import { fmtInt, formatDistance, formatDuration, formatWeight } from '../lib/format'
import { fx } from '../lib/fxSound'
import { buzz } from '../lib/haptics'
import { bodyMap } from '../game/bodyMap'
import { BodyPicture } from '../ui/BodyPicture'
import { sparks, type Sparks } from '../ui/fxCanvas'

/** Je Rang: Name, helle, mittlere und dunkle Farbe der Fassung */
const RANKS = [
  ['Rookie', '#c3cae6', '#6b739c', '#343a5c'],
  ['Bronze', '#ffd0a0', '#d08a4e', '#6b3a18'],
  ['Silver', '#ffffff', '#b9c6e4', '#5a6690'],
  ['Gold', '#fff0a8', '#ffc933', '#8a5b00'],
  ['Platinum', '#dbfff6', '#5fdcc4', '#14685c'],
  ['Diamond', '#e8fdff', '#52d8ff', '#14568f'],
  ['Master', '#e6d6ff', '#9d6bff', '#3a1787'],
  ['Legend', '#ffe9b0', '#ff9a2e', '#a3330a'],
  ['Mythic', '#ffc2cc', '#ff3d62', '#7a0022'],
  ['Infinity', '#ffffff', '#b98cff', '#3b4bff'],
] as const

const rankVars = (r: number) => ({ '--a': RANKS[r][1], '--b': RANKS[r][2], '--c': RANKS[r][3] }) as React.CSSProperties

function bestText(sets: readonly SetRecord[], s: Settings): string {
  const b = bestSet(sets)
  if (!b) return '—'
  if (b.distanceKm) return formatDistance(b.distanceKm, s.distanceUnit)
  if (b.weightKg > 0 && b.reps > 0) return `${formatWeight(b.weightKg, s.weightUnit)} × ${b.reps}`
  if (b.reps > 0) return `${b.reps} Wdh.`
  return b.durationSec ? formatDuration(b.durationSec) : '—'
}

interface CardProps {
  m: Mastery
  rank: number
  level: number
  share: number
  shiny: boolean
  figure?: Figure
}

/** Die Sammelkarte selbst. Als Knopf im Raster, als Bild in der Großansicht. */
function CardFace({ m, level, rank, share, shiny, figure }: CardProps) {
  const ex = getExercise(m.exerciseId)
  const points = level === m.level ? m.points : levelPoints(level)
  return (
    <span className="tc-in">
      <span className="tc-art"><BodyPicture map={bodyMap([m.exerciseId])} figure={figure} width={420} /></span>
      <span className="tc-group">{ex.group}</span>
      <span className="tc-level num">{level}</span>
      {m.stars > 0 && <span className="tc-stars" role="img" aria-label={`Prestige ${m.stars}`}>{'★'.repeat(m.stars)}</span>}
      <span className="tc-foot">
        <strong className="tc-name">{ex.name}</strong>
        <span className="tc-rank">{RANKS[rank][0]}{shiny ? ' · Glanz' : ''}</span>
        <span className="tc-bar" role="progressbar" aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Fortschritt ${ex.name}`}><i style={{ width: `${share * 100}%` }} /></span>
        <span className="tc-points">{level >= MASTERY.maxLevel ? 'Höchste Stufe' : `${points} / ${levelPoints(level + 1)} Punkte`}</span>
      </span>
      <span className="tc-deco" aria-hidden="true"><i /><i /><i /><i /></span>
      <span className="tc-holo" />
    </span>
  )
}

function CardView({ m, sets, shiny, from, settings: s, onClose }: { m: Mastery; sets: readonly SetRecord[]; shiny: boolean; /** Rang vor dem Aufstieg, wenn er gerade gefeiert wird */ from?: number; settings: Settings; onClose: () => void }) {
  const rank = rankIndex(m.level)
  const still = document.documentElement.classList.contains('reduce-motion')
  const [phase, setPhase] = useState<'idle' | 'charge' | 'pop'>(from !== undefined && !still ? 'charge' : 'idle')
  const [run, setRun] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const show = useRef<Sparks | null>(null)
  const [asking, setAsking] = useState(false)
  const before = from ?? rank - 1
  const shown = phase === 'charge' ? before : rank
  const name = getExercise(m.exerciseId).name
  const next = MASTERY_TIERS[rank]

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    if (!still) show.current = sparks(canvas.current!)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', esc)
    fx(s.sound, 'whoosh')
    return () => {
      document.body.style.overflow = ''
      removeEventListener('keydown', esc)
      show.current?.stop()
    }
    // Einmal je Öffnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { show.current?.ambient(RANKS[shown][2], 0.3) }, [shown])

  useEffect(() => {
    if (phase !== 'charge') return
    fx(s.sound, 'charge')
    const t = setTimeout(() => {
      setPhase('pop')
      fx(s.sound, 'levelup')
      buzz(s.haptics, [60, 40, 140])
      const b = stage.current!.getBoundingClientRect()
      show.current?.burst(b.left + b.width / 2, b.top + b.height / 2, [RANKS[rank][1], RANKS[rank][2], '#ffffff'], 120)
      show.current?.burst(b.left + b.width / 2, b.top + b.height / 2, [RANKS[rank][1], RANKS[rank][2], RANKS[rank][3]], 50, true)
    }, 1100)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, run])

  const prestige = async () => {
    setAsking(false)
    if (!(await prestigeCard(db, m.exerciseId))) return
    saveRanks({ ...seenRanks(), [m.exerciseId]: 0 })
    setPhase('pop')
    fx(s.sound, 'levelup')
    buzz(s.haptics, [60, 40, 140])
    const b = stage.current!.getBoundingClientRect()
    show.current?.burst(b.left + b.width / 2, b.top + b.height / 2, ['#ffe27a', '#ffc933', '#ffffff'], 140)
    stage.current!.scrollIntoView({ block: 'center' })
  }

  const tilt = (e: React.PointerEvent) => {
    if (still) return
    const card = stage.current!.firstElementChild as HTMLElement
    const b = stage.current!.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5
    card.style.transform = `rotateY(${x * 22}deg) rotateX(${-y * 18}deg)`
    card.style.setProperty('--px', `${(x + 0.5) * 100}%`)
  }
  const level = () => (stage.current!.firstElementChild as HTMLElement).style.removeProperty('transform')

  return createPortal(
    <div className="tc-view" role="dialog" aria-modal="true" aria-label={`Karte ${name}`}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="tc-wrap">
        <button className="icon-btn tc-close" aria-label="Schließen" autoFocus onClick={onClose}>✕</button>
        <div className={`tc-stage ${phase}`} ref={stage} onPointerMove={tilt} onPointerLeave={level} onPointerUp={level}>
          <div key={`${shown}-${run}`} className={`tc r${shown} ${shiny ? 'shiny' : ''}`} style={rankVars(shown)}>
            <CardFace m={m} rank={shown} level={phase === 'charge' ? MASTERY_TIERS[rank - 1].level - 1 : m.level} share={phase === 'charge' ? 1 : m.share} shiny={shiny} figure={s.figure} />
          </div>
        </div>
        {from !== undefined && rank > from && phase !== 'charge' && <p className="tc-up" role="status" style={{ color: RANKS[rank][2] }}>Aufstieg: {RANKS[rank][0]}!</p>}
        <div className="tc-stats">
          <div><b className="num">{fmtInt(m.sets)}</b><span>Sätze</span></div>
          <div><b className="num">{fmtInt(sets.filter((x) => x.prs?.length).length)}</b><span>Rekorde</span></div>
          <div><b className="num">{bestText(sets, s)}</b><span>Bestwert</span></div>
        </div>
        <p className="muted tc-next">{next ? `Noch ${fmtInt(levelPoints(next.level) - m.points)} Punkte bis ${next.name}.` : 'Höchster Rang erreicht.'}</p>
        {rank > 0 && !still && (
          <button className="btn-ghost" disabled={phase === 'charge'} onClick={() => { setRun(run + 1); setPhase('charge') }}>Aufstieg nochmal ansehen</button>
        )}
        {canPrestige(m) && phase !== 'charge' && (asking ? (
          <div className="tc-prestige card">
            <p>Die Karte beginnt wieder bei <b>Rookie</b> und bekommt <b>einen Stern</b>. Sätze, Rekorde und Bestwert bleiben. Das lässt sich nicht rückgängig machen.</p>
            <div className="tc-prestige-row">
              <button className="btn-ghost" onClick={() => setAsking(false)}>Abbrechen</button>
              <button className="tc-prestige-btn" onClick={prestige}>Stern holen</button>
            </div>
          </div>
        ) : (
          <button className="tc-prestige-btn" onClick={() => { fx(s.sound, 'tap'); setAsking(true) }}>★ Prestige</button>
        ))}
        <h2>Ränge dieser Karte</h2>
        <div className="tc-ladder">
          {RANKS.map(([r, a], i) => (
            <div key={r} className={`r${i} ${i > rank ? 'no' : i === rank ? 'is' : ''}`} style={{ '--a': a } as React.CSSProperties}>
              <i aria-hidden="true" />
              {r}
              <span className="muted">{i ? `ab ${MASTERY_TIERS[i - 1].level}` : 'Start'}</span>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function MasteryPage({ settings }: { settings: Settings }) {
  const nav = useNavigate()
  const list = useMastery()
  const shines = useShines()
  const sets = useLiveQuery(async () => db.sets.toArray(), [])
  const [group, setGroup] = useState('Alle')
  const [open, setOpen] = useState<{ id: string; from?: number } | null>(null)
  const [ups, setUps] = useState<Record<string, number>>({})

  // Beim ersten Laden merken, welche Karten aufgestiegen sind
  const checked = useRef(false)
  useEffect(() => {
    if (!list || checked.current) return
    checked.current = true
    const seen = seenRanks()
    const fresh = rankUps(seen, list)
    setUps(fresh)
    const ranks = { ...seen }
    for (const m of list) if (!(m.exerciseId in fresh)) ranks[m.exerciseId] = rankIndex(m.level)
    saveRanks(ranks)
  }, [list])

  const openCard = (id: string) => {
    fx(settings.sound, 'tap')
    setOpen({ id, from: ups[id] })
    if (id in ups) {
      const m = list!.find((x) => x.exerciseId === id)!
      saveRanks({ ...seenRanks(), [id]: rankIndex(m.level) })
      setUps((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== id)))
    }
  }

  const groups = ['Alle', ...new Set((list ?? []).map((m) => getExercise(m.exerciseId).group))]
  const shown = (list ?? []).filter((m) => group === 'Alle' || getExercise(m.exerciseId).group === group)
  const card = open && list?.find((m) => m.exerciseId === open.id)

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Deine Übungen</div>
          <h1>Karten</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>
      <p className="muted" style={{ margin: 0 }}>
        Jede trainierte Übung bekommt eine Karte. Sie wird mit jedem Arbeitssatz (1 Punkt) und jedem Rekord (5 Punkte) besser. Ab Stufe {MASTERY_TIERS[0].level} trägt sie einen Rang.
        Ab {CARD_PRESTIGE.fromTier} kannst du sie freiwillig neu beginnen und bekommst dafür einen Stern. Glanz bekommst du aus Rekord-Kisten.
      </p>

      {list && list.length === 0 && <div className="card muted">Noch keine Übung trainiert. Nach deinem ersten Workout bekommst du deine erste Karte.</div>}

      {list && list.length > 0 && (
        <div className="tc-sum">
          <div><b className="num">{list.length}</b><span>Karten</span></div>
          <div><b className="num">{Math.max(...list.map((m) => m.level))}</b><span>Höchste Stufe</span></div>
          <div><b className="num">{list.filter((m) => shines?.has(m.exerciseId)).length}</b><span>mit Glanz</span></div>
        </div>
      )}
      {groups.length > 2 && (
        <div className="tc-chips" role="group" aria-label="Muskelgruppe">
          {groups.map((g) => <button key={g} className={g === group ? 'on' : ''} aria-pressed={g === group} onClick={() => { fx(settings.sound, 'tap'); setGroup(g) }}>{g}</button>)}
        </div>
      )}

      <div className="cards-grid">
        {shown.map((m) => {
          const rank = m.exerciseId in ups ? ups[m.exerciseId] : rankIndex(m.level)
          const shiny = shines?.has(m.exerciseId) ?? false
          return (
            <button key={m.exerciseId} className={`tc r${rank} ${shiny ? 'shiny' : ''} ${m.exerciseId in ups ? 'ready' : ''}`} style={rankVars(rank)} onClick={() => openCard(m.exerciseId)}>
              <CardFace m={m} rank={rank} level={m.level} share={m.share} shiny={shiny} figure={settings.figure} />
              {m.exerciseId in ups && <span className="tc-badge">Aufstieg!</span>}
            </button>
          )
        })}
      </div>

      <section className="section">
        <h2>Ränge</h2>
        <div className="card" style={{ display: 'grid', gap: 6 }}>
          {MASTERY_TIERS.map((t, i) => (
            <div key={t.name} className="card-row">
              <span style={{ color: RANKS[i + 1][2], fontWeight: 700 }}>{t.name}</span>
              <span className="muted">ab Stufe {t.level}</span>
            </div>
          ))}
        </div>
      </section>

      {card && sets && (
        <CardView m={card} sets={sets.filter((x) => x.exerciseId === card.exerciseId)} shiny={shines?.has(card.exerciseId) ?? false} from={open!.from} settings={settings} onClose={() => setOpen(null)} />
      )}
    </div>
  )
}
