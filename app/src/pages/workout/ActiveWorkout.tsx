import { motion, AnimatePresence } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getExercise } from '../../config/exercises'
import { addExerciseToWorkout, deleteSet, discardWorkout, finishWorkout, getLastEntry, logSet, useWorkoutSets } from '../../db/workouts'
import type { Settings, WorkoutRecord } from '../../db/types'
import { epley1RM, paceSecPerKm, setVolume } from '../../game/strength'
import {
  displayToKm, formatClock, formatPace, formatVolume, formatWeight, fromDisplayWeight, fmt, kmToDisplay,
  toDisplayWeight, weightStepDisplay,
} from '../../lib/format'
import { buzz } from '../../lib/haptics'
import { Sheet } from '../../ui/Sheet'
import { BigStepper } from './BigStepper'
import { ExercisePicker } from './ExercisePicker'
import { RestCard, type RestState } from './RestCard'

export function ActiveWorkout({ workout, settings: s }: { workout: WorkoutRecord; settings: Settings }) {
  const nav = useNavigate()
  const wid = workout.id!
  const sets = useWorkoutSets(wid)

  const [idx, setIdx] = useState(0)
  const count = workout.exerciseIds.length
  const i = Math.min(idx, Math.max(0, count - 1))
  const exId = workout.exerciseIds[i]
  const ex = exId ? getExercise(exId) : null
  const isRun = ex?.type === 'run'

  const [weightKg, setWeightKg] = useState(0)
  const [reps, setReps] = useState(8)
  const [distanceKm, setDistanceKm] = useState(5)
  const [durationSec, setDurationSec] = useState(1800)
  const [warmup, setWarmup] = useState(false)
  const [rest, setRest] = useState<RestState | null>(null)
  const [picker, setPicker] = useState(false)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [flash, setFlash] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  // Startwerte: zuletzt benutzte Werte dieser Uebung, sonst Standard.
  useEffect(() => {
    if (!exId) return
    const e = getExercise(exId)
    let alive = true
    void getLastEntry(exId).then((l) => {
      if (!alive) return
      if (e.type === 'run') {
        setDistanceKm(l?.distanceKm ?? 5)
        setDurationSec(l?.durationSec ?? 1800)
      } else {
        setWeightKg(l?.weightKg ?? e.startKg)
        setReps(l?.reps ?? 8)
      }
      setWarmup(false)
    })
    return () => {
      alive = false
    }
  }, [exId])

  const exSets = sets.filter((x) => x.exerciseId === exId)
  const working = sets.filter((x) => !x.warmup)
  const totalVolume = working.reduce((a, x) => a + setVolume(x.weightKg, x.reps), 0)

  const stepW = ex ? weightStepDisplay(ex.stepKg || 2.5, s.weightUnit) : 2.5
  const changeWeight = (dir: 1 | -1) => {
    const shown = toDisplayWeight(weightKg, s.weightUnit)
    const next = Math.max(0, shown + dir * stepW)
    setWeightKg(fromDisplayWeight(next, s.weightUnit))
  }
  const distStep = s.distanceUnit === 'km' ? 0.5 : 0.25
  const changeDistance = (dir: 1 | -1) => {
    const shown = kmToDisplay(distanceKm, s.distanceUnit)
    setDistanceKm(displayToKm(Math.max(0.25, Math.round((shown + dir * distStep) * 100) / 100), s.distanceUnit))
  }

  const restSecFor = () => {
    if (!ex || ex.type === 'run') return 0
    const base = s.restSeconds[ex.type]
    return warmup ? Math.min(base, 60) : base
  }

  const onLog = useCallback(async () => {
    if (!ex) return
    buzz(s.haptics, 25)
    await logSet(
      isRun
        ? { workoutId: wid, exerciseId: ex.id, warmup: false, weightKg: 0, reps: 0, distanceKm, durationSec }
        : { workoutId: wid, exerciseId: ex.id, warmup, weightKg, reps },
    )
    setFlash((f) => f + 1)
    const sec = restSecFor()
    if (sec > 0) setRest({ endsAt: Date.now() + sec * 1000, total: sec })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ex, isRun, wid, distanceKm, durationSec, warmup, weightKg, reps, s.haptics])

  const onFinish = async () => {
    if (working.length === 0 && sets.length === 0) {
      await discardWorkout(wid)
      nav('/', { replace: true })
      return
    }
    await finishWorkout(wid)
    nav(`/workout/fertig/${wid}`, { replace: true })
  }

  const goNext = () => {
    setRest(null)
    if (i < count - 1) setIdx(i + 1)
    else setConfirmEnd(true)
  }

  const elapsed = (now - workout.startedAt) / 1000
  const oneRm = !isRun && weightKg > 0 && reps > 0 ? formatWeight(epley1RM(weightKg, reps), s.weightUnit) : undefined
  const nextSetNo = exSets.filter((x) => !x.warmup).length + 1

  return (
    <div className="app">
      <header className="header">
        <div style={{ minWidth: 0 }}>
          <div className="eyebrow">
            {workout.session}{count > 0 ? ` · Übung ${i + 1} von ${count}` : ''}
          </div>
          <h1 style={{ fontSize: 30 }}>{ex ? ex.name : 'Noch keine Übung'}</h1>
        </div>
        <div className="header-right">
          <span className="num" style={{ color: 'var(--cyan)', fontSize: 24 }} aria-label="Trainingsdauer">
            {formatClock(elapsed)}
          </span>
        </div>
      </header>

      {count > 0 && (
        <nav className="segments" aria-label="Übungen">
          {workout.exerciseIds.map((id, k) => {
            const done = sets.some((x) => x.exerciseId === id && !x.warmup)
            return (
              <button
                key={id}
                type="button"
                aria-label={`${getExercise(id).name}${done ? ' (erledigt)' : ''}`}
                aria-current={k === i}
                className={`seg ${k === i ? 'now' : done ? 'done' : ''}`}
                onClick={() => { setIdx(k); setRest(null) }}
              />
            )
          })}
        </nav>
      )}

      {!ex ? (
        <div className="card">
          <p style={{ marginTop: 0 }}>Füge deine erste Übung hinzu, um loszulegen.</p>
          <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => setPicker(true)}>Übung hinzufügen</button>
        </div>
      ) : (
        <>
          <section className="card sets-card" aria-label="Sätze dieser Übung">
            <AnimatePresence initial={false}>
              {exSets.map((x, k) => (
                <motion.div
                  key={x.id}
                  className="set-row"
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  layout
                >
                  <span className={x.warmup ? 'muted' : 'logged'}>
                    {x.warmup ? 'Aufwärmen' : `Satz ${exSets.slice(0, k + 1).filter((y) => !y.warmup).length}`} ·{' '}
                    {isRun
                      ? `${fmt(kmToDisplay(x.distanceKm ?? 0, s.distanceUnit))} ${s.distanceUnit} · ${formatClock(x.durationSec ?? 0)} · ${formatPace(paceSecPerKm(x.durationSec ?? 0, x.distanceKm ?? 0), s.distanceUnit)}`
                      : `${formatWeight(x.weightKg, s.weightUnit)} × ${x.reps}`}
                  </span>
                  <button type="button" className="del" aria-label="Satz löschen" onClick={() => void deleteSet(x.id!)}>✕</button>
                </motion.div>
              ))}
            </AnimatePresence>
            <div className="set-row current">
              <span style={{ color: 'var(--violet)', fontWeight: 700 }}>
                {isRun ? 'Lauf · läuft' : warmup ? 'Aufwärmsatz · läuft' : `Satz ${nextSetNo} · läuft`}
              </span>
              {!isRun && (
                <button type="button" role="switch" aria-checked={warmup} className={`chip ${warmup ? 'on' : ''}`} onClick={() => setWarmup(!warmup)}>
                  Aufwärmen
                </button>
              )}
            </div>
          </section>

          {isRun ? (
            <>
              <BigStepper
                label="Distanz"
                value={fmt(kmToDisplay(distanceKm, s.distanceUnit))}
                unit={s.distanceUnit}
                haptics={s.haptics}
                onMinus={() => changeDistance(-1)}
                onPlus={() => changeDistance(1)}
              />
              <BigStepper
                label="Zeit"
                value={formatClock(durationSec)}
                unit="min"
                haptics={s.haptics}
                onMinus={() => setDurationSec(Math.max(60, durationSec - 60))}
                onPlus={() => setDurationSec(durationSec + 60)}
              />
              <div className="card muted">
                Pace: <strong style={{ color: 'var(--text)' }}>{formatPace(paceSecPerKm(durationSec, distanceKm), s.distanceUnit)}</strong>
              </div>
            </>
          ) : (
            <>
              <BigStepper
                label="Gewicht"
                value={fmt(toDisplayWeight(weightKg, s.weightUnit))}
                unit={s.weightUnit}
                haptics={s.haptics}
                big
                onMinus={() => changeWeight(-1)}
                onPlus={() => changeWeight(1)}
              />
              <BigStepper
                label="Wiederholungen"
                value={String(reps)}
                haptics={s.haptics}
                big
                onMinus={() => setReps(Math.max(1, reps - 1))}
                onPlus={() => setReps(Math.min(99, reps + 1))}
              />
              <RestCard rest={rest} haptics={s.haptics} oneRm={oneRm} onSkip={() => setRest(null)} onAdd={() => rest && setRest({ ...rest, endsAt: rest.endsAt + 15000, total: rest.total + 15 })} />
            </>
          )}
        </>
      )}

      <div className="footer-actions">
        {ex && (
          <motion.button
            key={flash}
            className="btn-primary"
            whileTap={{ scale: 0.97 }}
            animate={flash ? { scale: [1, 1.03, 1] } : undefined}
            transition={{ duration: 0.25 }}
            onClick={() => void onLog()}
          >
            {isRun ? 'Lauf speichern' : warmup ? 'Aufwärmsatz speichern' : `Satz abschließen · ${formatWeight(setVolume(weightKg, reps), s.weightUnit)}`}
          </motion.button>
        )}
        <div className="two-btns">
          {ex && (
            <button className="btn-ghost" onClick={goNext}>{i < count - 1 ? 'Nächste Übung' : 'Fertig'}</button>
          )}
          <button className="btn-ghost" onClick={() => setPicker(true)}>+ Übung</button>
          <button className="btn-ghost" onClick={() => setConfirmEnd(true)}>Beenden</button>
        </div>
      </div>

      <ExercisePicker
        open={picker}
        taken={workout.exerciseIds}
        onClose={() => setPicker(false)}
        onPick={(id) => {
          void addExerciseToWorkout(wid, id).then(() => {
            const at = workout.exerciseIds.indexOf(id)
            setIdx(at >= 0 ? at : workout.exerciseIds.length)
            setRest(null)
          })
          setPicker(false)
        }}
      />

      <Sheet open={confirmEnd} title="Workout beenden?" onClose={() => setConfirmEnd(false)}>
        <p className="muted" style={{ margin: 0 }}>
          {sets.length === 0
            ? 'Du hast noch keinen Satz geloggt. Das Workout wird verworfen.'
            : `${working.length} Arbeitssätze · ${formatVolume(totalVolume, s.weightUnit)} Volumen · ${formatClock(elapsed)}`}
        </p>
        <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => void onFinish()}>
          {sets.length === 0 ? 'Verwerfen' : 'Workout beenden'}
        </button>
        <button className="btn-ghost" onClick={() => setConfirmEnd(false)}>Weitertrainieren</button>
      </Sheet>
    </div>
  )
}

