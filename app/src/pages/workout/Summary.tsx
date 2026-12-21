import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { ALMOST_THERE } from '../../config/balance'
import { getExercise } from '../../config/exercises'
import { db } from '../../db/db'
import type { PrType, Settings, SetRecord, WorkoutRecord, XpSource } from '../../db/types'
import { useStreak } from '../../db/workouts'
import { levelFromXp } from '../../game/level'
import { setVolume } from '../../game/strength'
import { fmt, fmtInt, formatClock, formatDistance, formatVolume } from '../../lib/format'
import { Celebration } from '../../ui/Celebration'

const SOURCE_LABEL: Record<XpSource, string> = {
  set: 'Sätze',
  pr: 'Rekorde',
  workout: 'Workout abgeschlossen',
  streak: 'Streak-Bonus',
  comeback: 'Wiederkehrer-Bonus',
}
const PR_LABEL: Record<PrType, string> = {
  weight: 'Gewicht', oneRm: '1RM', reps: 'Wiederholungen', distance: 'Distanz', pace: 'Pace',
}

function totals(w: WorkoutRecord, sets: SetRecord[]) {
  const working = sets.filter((x) => !x.warmup)
  return {
    sec: ((w.endedAt ?? Date.now()) - w.startedAt) / 1000,
    sets: working.filter((x) => !x.distanceKm).length,
    volume: working.reduce((a, x) => a + setVolume(x.weightKg, x.reps), 0),
    km: working.reduce((a, x) => a + (x.distanceKm ?? 0), 0),
  }
}

export function Summary({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const id = Number(useParams().id)
  const finish = useLocation().state as { xpBefore: number; xpAfter: number } | null
  const [levelUpSeen, setLevelUpSeen] = useState(false)
  const streak = useStreak()

  const data = useLiveQuery(async () => {
    const w = await db.workouts.get(id)
    if (!w) return null
    const setsOf = (wid: number) => db.sets.where('workoutId').equals(wid).toArray()
    const before = await db.workouts.where('startedAt').below(w.startedAt).reverse().sortBy('startedAt')
    const prev = before.find((x) => x.counted && x.session === w.session)
    return {
      w,
      sets: await setsOf(id),
      log: await db.xpLog.where('workoutId').equals(id).toArray(),
      profile: await db.profile.get('main'),
      prev: prev ? totals(prev, await setsOf(prev.id!)) : null,
    }
  }, [id])
  if (!data) return null

  const { w, sets, log, prev, profile } = data
  const now = totals(w, sets)
  const xpToday = log.reduce((a, e) => a + e.amount, 0)
  const bySource = (Object.keys(SOURCE_LABEL) as XpSource[])
    .map((k) => ({ k, xp: log.filter((e) => e.source === k).reduce((a, e) => a + e.amount, 0) }))
    .filter((x) => x.xp > 0)
  const totalXp = profile?.xp ?? 0
  const lv = levelFromXp(totalXp)
  const start = levelFromXp(Math.max(0, totalXp - xpToday))
  const records = sets.filter((x) => x.prs?.length)
  const recordRows = [...new Set(records.map((r) => r.exerciseId))].map((e) => ({
    e,
    types: [...new Set(records.filter((r) => r.exerciseId === e).flatMap((r) => r.prs!))],
  }))
  const leveledOnFinish = finish && levelFromXp(finish.xpAfter).level > levelFromXp(finish.xpBefore).level

  const compare = (cur: number, old: number, f: (n: number) => string) => {
    const d = cur - old
    const pct = old > 0 ? Math.round((d / old) * 100) : 0
    if (Math.abs(pct) < 1) return <span className="muted">wie zuvor</span>
    return (
      <span style={{ color: d > 0 ? 'var(--lime)' : 'var(--muted)' }}>
        {d > 0 ? '+' : '−'}{f(Math.abs(d))}
      </span>
    )
  }

  return (
    <div className="app">
      <div>
        <div className="eyebrow">Workout geschafft</div>
        <h1>{w.session}</h1>
      </div>

      <motion.section className="card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="card-row">
          <span className="num xp-today">+{fmtInt(xpToday)} XP</span>
          <span className="num" style={{ color: 'var(--violet)', fontWeight: 700 }}>
            {lv.level > start.level ? `Level ${start.level} → ${lv.level}` : `Level ${lv.level}`}
          </span>
        </div>
        <div className="bar xp" style={{ margin: '12px 0 10px' }}>
          <motion.div
            initial={{ width: `${lv.level > start.level ? 0 : start.progress * 100}%` }}
            animate={{ width: `${lv.progress * 100}%` }}
            transition={{ duration: 1, delay: 0.3, ease: 'easeOut' }}
          />
        </div>
        <div className={lv.progress >= ALMOST_THERE ? 'almost' : 'muted'}>
          {lv.isMax
            ? 'Maximales Level erreicht'
            : `${lv.progress >= ALMOST_THERE ? 'Fast geschafft: noch' : 'Noch'} ${fmtInt(lv.xpRemaining)} XP bis Level ${lv.level + 1}`}
        </div>
        <div className="xp-lines">
          {bySource.map(({ k, xp }) => (
            <div className="card-row" key={k}>
              <span className="muted">{SOURCE_LABEL[k]}</span>
              <span className="num">+{fmtInt(xp)}</span>
            </div>
          ))}
        </div>
        {!w.counted && <div className="muted">Kurze Einheit: Ab 3 Arbeitssätzen oder 10 Minuten Laufen zählt sie für Streak und Abschluss-Bonus.</div>}
      </motion.section>

      {recordRows.length > 0 && (
        <section className="card">
          <div className="eyebrow" style={{ color: 'var(--lime)' }}>Neue Rekorde</div>
          {recordRows.map(({ e, types }) => (
            <div className="card-row" key={e} style={{ marginTop: 8 }}>
              <strong>{getExercise(e).name}</strong>
              <span className="muted" style={{ textAlign: 'right' }}>{types.map((t) => PR_LABEL[t]).join(', ')}</span>
            </div>
          ))}
        </section>
      )}

      <section className="card">
        <div className="eyebrow">{prev ? `Vergleich zur letzten Einheit „${w.session}“` : 'Diese Einheit'}</div>
        <div className="compare">
          <span className="muted">Dauer</span>
          <span className="num">{formatClock(now.sec)}</span>
          <span />
          {now.sets > 0 && (
            <>
              <span className="muted">Sätze</span>
              <span className="num">{now.sets}</span>
              {prev ? compare(now.sets, prev.sets, fmt) : <span />}
              <span className="muted">Volumen</span>
              <span className="num">{formatVolume(now.volume, s.weightUnit)}</span>
              {prev ? compare(now.volume, prev.volume, (n) => formatVolume(n, s.weightUnit)) : <span />}
            </>
          )}
          {now.km > 0 && (
            <>
              <span className="muted">Distanz</span>
              <span className="num">{formatDistance(now.km, s.distanceUnit)}</span>
              {prev ? compare(now.km, prev.km, (n) => formatDistance(n, s.distanceUnit)) : <span />}
            </>
          )}
        </div>
        {!prev && <div className="muted">Beim nächsten Mal siehst du hier den Vergleich.</div>}
      </section>

      {streak && (
        <section className="card card-row">
          <span className="muted">Streak</span>
          <strong className="num" style={{ color: 'var(--orange)' }}>
            {streak.days} {streak.days === 1 ? 'Tag' : 'Tage'} · {streak.freezes} {streak.freezes === 1 ? 'Freeze' : 'Freezes'}
          </strong>
        </section>
      )}

      <div className="footer-actions">
        <button className="btn-primary" onClick={() => nav('/', { replace: true })}>Zum Dashboard</button>
      </div>

      <AnimatePresence>
        {leveledOnFinish && !levelUpSeen && (
          <Celebration
            settings={s}
            data={{ xpGained: finish.xpAfter - finish.xpBefore, xpBefore: finish.xpBefore, xpAfter: finish.xpAfter, streakDays: streak?.days ?? 0 }}
            onClose={() => {
              setLevelUpSeen(true)
              nav('.', { replace: true, state: null })
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
