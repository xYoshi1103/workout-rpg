import { REP_RANGES } from '../config/balance'
import type { ExerciseType, Goal, SetRecord } from '../db/types'

export interface Suggestion {
  weightKg: number
  reps: number
  kind: 'more-weight' | 'more-reps'
}

/**
 * Doppelte Progression: erst Wiederholungen bis zum oberen Ende des Zielbereichs
 * steigern, dann Gewicht erhöhen und unten neu beginnen.
 * `last` = Arbeitssätze der letzten Einheit mit dieser Übung.
 */
export function suggestNext(
  last: readonly Pick<SetRecord, 'weightKg' | 'reps'>[],
  type: ExerciseType,
  goal: Goal,
  stepKg: number,
  timed = false,
): Suggestion | null {
  if (last.length === 0 || type === 'run') return null
  const weightKg = Math.max(...last.map((s) => s.weightKg))
  const reps = Math.min(...last.filter((s) => s.weightKg === weightKg).map((s) => s.reps))
  if (stepKg <= 0) return { weightKg, reps: reps + (timed ? 5 : 1), kind: 'more-reps' }

  const [low, high] = REP_RANGES[goal][type]
  if (reps >= high) return { weightKg: weightKg + stepKg, reps: low, kind: 'more-weight' }
  return { weightKg, reps: Math.max(low, reps + 1), kind: 'more-reps' }
}
