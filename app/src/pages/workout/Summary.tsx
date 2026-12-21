import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams } from 'react-router-dom'
import { getExercise } from '../../config/exercises'
import { db } from '../../db/db'
import type { Settings } from '../../db/types'
import { setVolume } from '../../game/strength'
import { fmt, formatClock, formatDistance, formatVolume } from '../../lib/format'

/** Einfache Zusammenfassung. Die volle Abschlusskarte (XP, Vergleich, Quests) folgt in Phase 3. */
export function Summary({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const id = Number(useParams().id)
  const data = useLiveQuery(async () => {
    const w = await db.workouts.get(id)
    const sets = await db.sets.where('workoutId').equals(id).toArray()
    return { w, sets }
  }, [id])
  if (!data?.w) return null
  const { w, sets } = data
  const working = sets.filter((x) => !x.warmup)
  const volume = working.reduce((a, x) => a + setVolume(x.weightKg, x.reps), 0)
  const km = working.reduce((a, x) => a + (x.distanceKm ?? 0), 0)
  const exercises = [...new Set(working.map((x) => x.exerciseId))]
  const dur = ((w.endedAt ?? Date.now()) - w.startedAt) / 1000

  return (
    <div className="app">
      <div>
        <div className="eyebrow">Workout geschafft</div>
        <h1>{w.session}</h1>
      </div>
      <div className="stats" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <div className="stat"><span className="eyebrow">Dauer</span><span className="num" style={{ color: 'var(--cyan)' }}>{formatClock(dur)}</span></div>
        <div className="stat"><span className="eyebrow">Sätze</span><span className="num" style={{ color: 'var(--lime)' }}>{working.filter((x) => !x.distanceKm).length}</span></div>
        <div className="stat"><span className="eyebrow">Volumen</span><span className="num" style={{ color: 'var(--violet)', fontSize: 26 }}>{formatVolume(volume, s.weightUnit)}</span></div>
        <div className="stat"><span className="eyebrow">Distanz</span><span className="num" style={{ color: 'var(--orange)', fontSize: 26 }}>{km ? formatDistance(km, s.distanceUnit) : '–'}</span></div>
      </div>
      <div className="card">
        <div className="eyebrow" style={{ marginBottom: 8 }}>Übungen · {fmt(exercises.length)}</div>
        {exercises.map((e) => (
          <div key={e} className="muted">{getExercise(e).name}</div>
        ))}
      </div>
      <p className="muted">XP, Level-Fortschritt und Vergleich zur letzten Einheit kommen in Phase 3.</p>
      <div className="footer-actions">
        <button className="btn-primary" onClick={() => nav('/', { replace: true })}>Zum Dashboard</button>
      </div>
    </div>
  )
}
