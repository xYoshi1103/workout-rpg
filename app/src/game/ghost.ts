import { GHOST } from '../config/engagement'
import type { SetRecord } from '../db/types'
import { epley1RM } from './strength'

export interface Ghost {
  set: SetRecord
  label: 'Vormonat' | 'Letztes Mal'
}

const DAY = 86400000

/** Wert zum Vergleichen: geschätztes 1RM mit Gewicht, sonst die Wiederholungen (Eigengewicht, Zeit). */
const strength = (weightKg: number, reps: number, useWeight: boolean) => (useWeight ? epley1RM(weightKg, reps) : reps)

/**
 * Dein bester Arbeitssatz aus einem früheren Workout: bevorzugt eines vor mindestens 3 Wochen ("Vormonat"),
 * sonst das letzte ("Letztes Mal"). Das laufende Workout zählt nicht.
 */
export function ghostFor(history: readonly SetRecord[], exerciseId: string, currentWorkoutId: number, now: number): Ghost | null {
  const past = history.filter((s) => s.exerciseId === exerciseId && s.workoutId !== currentWorkoutId && !s.warmup && s.reps > 0)
  if (past.length === 0) return null
  const lastOf = (list: readonly SetRecord[]) => {
    const wid = list.reduce((a, s) => (s.loggedAt > a.loggedAt ? s : a)).workoutId
    return list.filter((s) => s.workoutId === wid)
  }
  const old = past.filter((s) => now - s.loggedAt >= GHOST.monthDays * DAY)
  const pool = old.length ? lastOf(old) : lastOf(past)
  const useWeight = pool.some((s) => s.weightKg > 0)
  const best = pool.reduce((a, s) => (strength(s.weightKg, s.reps, useWeight) > strength(a.weightKg, a.reps, useWeight) ? s : a))
  return { set: best, label: old.length ? 'Vormonat' : 'Letztes Mal' }
}

/** Abstand zum Geist in Prozent (positiv = du bist vorn). */
export function ghostDelta(weightKg: number, reps: number, ghost: Ghost): number {
  const useWeight = ghost.set.weightKg > 0 || weightKg > 0
  const g = strength(ghost.set.weightKg, ghost.set.reps, useWeight)
  if (g <= 0) return 0
  return Math.round((strength(weightKg, reps, useWeight) / g - 1) * 1000) / 10
}
