import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'framer-motion'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getExercise } from '../../config/exercises'
import { ORE_BY_ID } from '../../config/mine'
import { db } from '../../db/db'
import { useStock } from '../../db/mine'
import { useProgram } from '../../db/program'
import { recapPath, useRecaps } from '../../db/recap'
import type { PrType, SetRecord, Settings, WorkoutRecord } from '../../db/types'
import { useToday } from '../../db/workouts'
import { bodyMap } from '../../game/bodyMap'
import { compareLoad } from '../../game/compare'
import { saleLines } from '../../game/mine'
import { formatMoney } from '../../game/money'
import { programOf, slotsOf } from '../../game/program'
import { shareFacts } from '../../game/shareCard'
import { isEndurance, setVolume } from '../../game/strength'
import { fmt, formatClock, formatDistance, formatVolume, formatWeight } from '../../lib/format'
import { whenText } from '../../lib/when'
import { TargetIcon } from '../../ui/GoalHit'
import { OreIcon, oreImage } from '../../ui/mine/OreIcon'
import { useSale } from '../../ui/mine/useSale'
import type { ShareContent } from '../../ui/shareImage'
import { Icon } from '../../ui/Icon'
import { ShareSheet } from '../../ui/ShareSheet'

const PR_LABEL: Record<PrType, string> = { weight: 'Gewicht', oneRm: 'geschätztes Maximum', reps: 'Wiederholungen', distance: 'Distanz', pace: 'Pace' }

function totals(w: WorkoutRecord, sets: SetRecord[]) {
  const working = sets.filter((x) => !x.warmup)
  return {
    sec: ((w.endedAt ?? Date.now()) - w.startedAt) / 1000,
    sets: working.filter((x) => !isEndurance(x)).length,
    volume: working.reduce((a, x) => a + setVolume(x.weightKg, x.reps), 0),
    km: working.reduce((a, x) => a + (x.distanceKm ?? 0), 0),
    cardio: working.reduce((a, x) => a + (x.distanceKm ? 0 : (x.durationSec ?? 0) / 60), 0),
  }
}

export function Summary({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const id = Number(useParams().id)
  const [share, setShare] = useState<ShareContent | null>(null)
  const today = useToday()
  const stock = useStock(today)
  const program = useProgram()
  const recaps = useRecaps()
  const { sell, show } = useSale(s, today)
  const data = useLiveQuery(async () => {
    const w = await db.workouts.get(id)
    if (!w) return null
    const setsOf = (wid: number) => db.sets.where('workoutId').equals(wid).toArray()
    const prev = (await db.workouts.where('startedAt').below(w.startedAt).reverse().sortBy('startedAt')).find((x) => x.counted && x.session === w.session)
    return { w, sets: await setsOf(id), haul: await db.hauls.get(id), prev: prev ? totals(prev, await setsOf(prev.id!)) : null }
  }, [id])
  if (!data) return null

  const { w, sets, haul, prev } = data
  const now = totals(w, sets)
  const slots = slotsOf(programOf(w.program?.id))
  const slot = w.program && slots[w.program.slot]
  const better = [...new Set(sets.filter((x) => x.goal).map((x) => x.exerciseId))]
  const records = sets.filter((x) => x.prs?.length)
  const recordRows = [...new Set(records.map((r) => r.exerciseId))].map((e) => ({ e, types: [...new Set(records.filter((r) => r.exerciseId === e).flatMap((r) => r.prs!))] }))
  const lifted = compareLoad(now.volume)?.text
  const lines = haul && stock ? saleLines(haul.ores, stock.mult, stock.furnace).reverse() : []
  /** Mit diesem Training wurde die Halbzeit oder der ganze Plan geschafft */
  const recap = recaps?.find((r) => r.run === w.program?.run && r.at === w.endedAt)
  const upNext = program?.next && `${whenText(program.nextDay, today)} geht es mit ${program.next.session} weiter.`

  const openShare = () => {
    const done = sets.filter((x) => !x.warmup)
    const best = recordRows[0]
    const top = best ? Math.max(0, ...records.filter((r) => r.exerciseId === best.e).map((r) => r.weightKg)) : 0
    setShare({
      date: new Date(w.startedAt).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' }),
      session: w.session,
      facts: shareFacts({ volumeKg: now.volume, km: now.km, cardioMin: now.cardio, sets: now.sets, seconds: now.sec, week: slot?.week }, s.weightUnit, s.distanceUnit),
      body: s.figure ?? 'm',
      figure: bodyMap([...new Set(done.map((x) => x.exerciseId))], (e) => done.filter((x) => x.exerciseId === e).length),
      record: best ? `${getExercise(best.e).name}${top > 0 ? ` ${formatWeight(top, s.weightUnit)}` : ''}` : undefined,
      ores: lines.slice(0, 3).map((l) => oreImage(l.ore.id)),
    })
  }
  const compare = (cur: number, old: number, f: (n: number) => string) => {
    const d = cur - old
    if (Math.abs(old > 0 ? Math.round((d / old) * 100) : 0) < 1) return <span className="muted">wie zuvor</span>
    return <span style={{ color: d > 0 ? 'var(--lime)' : 'var(--muted)' }}>{d > 0 ? '+' : '−'}{f(Math.abs(d))}</span>
  }
  const line = (name: string, cur: number, old: number | undefined, f: (n: number) => string) => cur > 0 && (
    <><span className="muted">{name}</span><span className="num">{f(cur)}</span>{old ? compare(cur, old, f) : <span />}</>
  )

  return (
    <div className="app">
      <header className="page-top">
        <h1>{w.session} geschafft</h1>
        <p className="muted">{[slot && `Woche ${slot.week}, Training ${slots.filter((x) => x.week === slot.week && x.index <= slot.index).length} von ${slots.filter((x) => x.week === slot.week).length}.`, upNext].filter(Boolean).join(' ')}</p>
      </header>

      {recap && (
        <button type="button" className="coach-card" onClick={() => nav(recapPath(recap))}>
          <span><strong>{recap.kind === 'full' ? 'Du hast den ganzen Plan geschafft!' : 'Halbzeit!'}</strong><small>Dein Rückblick ist da. Schau, was du bewegt hast.</small></span><Icon name="next" />
        </button>
      )}
      {haul && stock && (
        <motion.section className="card store full" aria-label="Deine Ausbeute" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="card-row"><strong>Deine Ausbeute</strong><span className="store-value num">{formatMoney(haul.soldFor ?? lines.reduce((a, l) => a + l.value, 0))}</span></div>
          <div className="ore-row">
            {lines.map((l, i) => (
              <motion.span key={l.ore.id} className="ore-chip" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.25 + i * 0.12, type: 'spring', stiffness: 320, damping: 14 }}>
                <OreIcon id={l.ore.id} size={62} /><b className="num">{formatMoney(l.count, 1)}</b><small>{l.ore.name}</small>
              </motion.span>
            ))}
          </div>
          {haul.block && <p className="muted">Mit dabei aus dem zerbrochenen Riesenblock: {Object.entries(haul.block).map(([k, n]) => `${formatMoney(n)} ${ORE_BY_ID[k]?.name}`).join(', ')}.</p>}
          {haul.soldFor == null
            ? <button className="btn-primary gold" onClick={() => void sell()}>Alles verkaufen</button>
            : <button className="btn-ghost" onClick={() => nav('/mine')}>Zur Mine</button>}
        </motion.section>
      )}
      {!haul && w.counted && <div className="preview">Das war mehr, als dein Plan vorsieht. Dafür gibt es kein Erz, denn Erholung bringt dich weiter.</div>}
      {!haul && !w.counted && <div className="preview">Kurze Einheit: Ab 3 Sätzen oder 10 Minuten Ausdauer zählt sie und bringt Erz.</div>}

      {recordRows.length > 0 && (
        <section className="card">
          <strong style={{ color: 'var(--lime)' }}>{recordRows.length === 1 ? 'Neuer Rekord' : `${recordRows.length} neue Rekorde`}</strong>
          {recordRows.map(({ e, types }) => (
            <div className="card-row" key={e} style={{ marginTop: 10 }}>
              <span>{getExercise(e).name}</span>
              <span className="muted" style={{ textAlign: 'right' }}>{types.map((t) => PR_LABEL[t]).join(', ')}</span>
            </div>
          ))}
        </section>
      )}
      {better.length > 0 && (
        <section className="card">
          <strong className="tr-better"><TargetIcon size={18} /> Besser als letztes Mal</strong>
          <p style={{ margin: '8px 0 0' }}>{better.map((e) => getExercise(e).name).join(', ')}</p>
        </section>
      )}

      <section className="card">
        <strong>{prev ? `Verglichen mit deinem letzten ${w.session}` : 'Dieses Training'}</strong>
        <div className="compare" style={{ marginTop: 10 }}>
          <span className="muted">Dauer</span><span className="num">{formatClock(now.sec)}</span><span />
          {line('Sätze', now.sets, prev?.sets, fmt)}
          {line('Bewegt', now.volume, prev?.volume, (n) => formatVolume(n, s.weightUnit))}
          {line('Distanz', now.km, prev?.km, (n) => formatDistance(n, s.distanceUnit))}
          {line('Cardio', now.cardio, prev?.cardio, (n) => `${Math.round(n)} min`)}
        </div>
        {lifted && <div className="compare-note">{lifted}</div>}
      </section>

      {sets.some((x) => !x.warmup) && <button className="btn-ghost" onClick={openShare}>Als Bild speichern oder teilen</button>}
      <div className="footer-actions"><button className="btn-primary" onClick={() => nav('/', { replace: true })}>Fertig</button></div>
      {show}
      <ShareSheet content={share} onClose={() => setShare(null)} />
    </div>
  )
}
