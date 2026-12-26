import { getExercise } from '../config/exercises'
import type { SetRecord, WorkoutRecord } from '../db/types'
import { dayNumber } from '../lib/date'
import { setVolume, isEndurance, machineKm } from './strength'
import { workoutCounts } from './xp'

/** Ein Workout, verdichtet für Saisons und Rückblicke. */
export interface WorkoutFact {
  id: number
  day: number
  session: string
  minutes: number
  counted: boolean
  /** Anteil am Wochenplan */
  share: number
  volumeKg: number
  km: number
  machineKm?: number
  sets: number
  mobilitySets: number
  /** Übungen mit mindestens einem Arbeitssatz */
  exerciseIds: string[]
  setsByExercise: Record<string, number>
  /** Übungen mit neuem Rekord (jede einmal) */
  records: string[]
}

export function workoutFact(w: WorkoutRecord, allSets: readonly SetRecord[]): WorkoutFact {
  const sets = allSets.filter((s) => !s.warmup)
  const setsByExercise: Record<string, number> = {}
  for (const s of sets) setsByExercise[s.exerciseId] = (setsByExercise[s.exerciseId] ?? 0) + 1
  const last = allSets.reduce((a, s) => Math.max(a, s.loggedAt), w.startedAt)
  return {
    id: w.id!,
    day: dayNumber(w.startedAt),
    session: w.session,
    minutes: Math.max(0, ((w.endedAt ?? last) - w.startedAt) / 60000),
    counted: w.counted ?? workoutCounts(allSets),
    share: w.share ?? 0.25,
    volumeKg: sets.reduce((a, s) => a + (s.distanceKm ? 0 : setVolume(s.weightKg, s.reps)), 0),
    km: sets.reduce((a, s) => a + (s.distanceKm ?? 0), 0),
    machineKm: sets.reduce((a, s) => a + machineKm(s), 0),
    sets: sets.filter((s) => !isEndurance(s)).length,
    mobilitySets: sets.filter((s) => getExercise(s.exerciseId).group === 'Mobility').length,
    exerciseIds: Object.keys(setsByExercise),
    setsByExercise,
    records: [...new Set(sets.filter((s) => s.prs?.length).map((s) => s.exerciseId))],
  }
}
