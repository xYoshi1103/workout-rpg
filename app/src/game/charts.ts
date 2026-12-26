import { getExercise } from '../config/exercises'
import type { SetRecord } from '../db/types'
import { weekStart } from '../lib/date'
import type { HistoryWorkout } from './quests'
import { epley1RM, paceSecPerKm, setVolume } from './strength'

export interface WeekPoint {
  /** Tageszahl des Montags */
  weekStart: number
  volumeKg: number
  km: number
  workouts: number
}

/** Die letzten `weeks` Wochen (älteste zuerst, laufende Woche zuletzt). Nur gezählte Workouts. */
export function weeklySeries(history: readonly HistoryWorkout[], today: number, weeks: number): WeekPoint[] {
  const current = weekStart(today)
  const out: WeekPoint[] = Array.from({ length: weeks }, (_, i) => ({
    weekStart: current - 7 * (weeks - 1 - i), volumeKg: 0, km: 0, workouts: 0,
  }))
  const byStart = new Map(out.map((p) => [p.weekStart, p]))
  for (const w of history) {
    if (!w.counted) continue
    const p = byStart.get(weekStart(w.day))
    if (!p) continue
    p.volumeKg += w.volumeKg
    p.km += w.km
    p.workouts += 1
  }
  return out
}

export type ExerciseMetric = 'oneRm' | 'reps' | 'distance' | 'minutes'

/** Womit der Verlauf einer Übung gemessen wird. */
export function metricFor(exerciseId: string): ExerciseMetric {
  const e = getExercise(exerciseId)
  if (e.type === 'run') return e.minutesOnly ? 'minutes' : 'distance'
  if (e.timed || e.bodyKg || e.startKg === 0) return 'reps'
  return 'oneRm'
}

export interface ExercisePoint {
  workoutId: number
  /** Tageszahl, an dem die Einheit stattfand (aus loggedAt) */
  at: number
  value: number
  pr: boolean
}

/** Pro Einheit der beste Wert (nach `metric`), aufsteigend nach Zeit. Aufwärmsätze zählen nicht. */
export function exerciseSeries(sets: readonly SetRecord[], metric: ExerciseMetric): ExercisePoint[] {
  const best = new Map<number, ExercisePoint>()
  for (const s of sets) {
    if (s.warmup) continue
    const v =
      metric === 'oneRm' ? epley1RM(s.weightKg, s.reps) : metric === 'reps' ? s.reps : metric === 'minutes' ? Math.round((s.durationSec ?? 0) / 60) : (s.distanceKm ?? 0)
    if (v <= 0) continue
    const cur = best.get(s.workoutId)
    const hasPr = !!s.prs?.length
    if (!cur) best.set(s.workoutId, { workoutId: s.workoutId, at: s.loggedAt, value: v, pr: hasPr })
    else {
      cur.value = Math.max(cur.value, v)
      cur.pr = cur.pr || hasPr
    }
  }
  return [...best.values()].sort((a, b) => a.at - b.at)
}

/** Kennzahlen zu einer Übung für die Bibliothek. */
export function exerciseSummary(sets: readonly SetRecord[]) {
  const work = sets.filter((s) => !s.warmup)
  const metric = work.length ? metricFor(work[0].exerciseId) : 'oneRm'
  const series = exerciseSeries(work, metric)
  const bestWeight = work.reduce((a, s) => Math.max(a, s.weightKg), 0)
  const bestRun = work.reduce((a, s) => (s.distanceKm && s.durationSec ? Math.min(a || Infinity, paceSecPerKm(s.durationSec, s.distanceKm)) : a), 0)
  return {
    metric,
    sessions: series.length,
    sets: work.length,
    volumeKg: work.reduce((a, s) => a + (s.distanceKm ? 0 : setVolume(s.weightKg, s.reps)), 0),
    bestWeight,
    bestValue: series.reduce((a, p) => Math.max(a, p.value), 0),
    bestPace: Number.isFinite(bestRun) ? bestRun : 0,
    prs: work.filter((s) => s.prs?.length).length,
    last: series[series.length - 1]?.at ?? null,
  }
}
