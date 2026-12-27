import type { SetRecord } from '../db/types'
import { epley1RM } from './strength'

/** Das Ziel einer Übung fürs nächste Mal. Die Werte kommen immer aus suggestNext. */
export interface GoalTarget {
  weightKg: number
  reps: number
}

type Lift = Pick<SetRecord, 'weightKg' | 'reps'>

/** Geschafft ist das Ziel mit mindestens diesem Gewicht und mindestens so vielen Wiederholungen. */
export const meetsGoal = (set: Lift, target: GoalTarget) => set.weightKg >= target.weightKg - 0.01 && set.reps >= target.reps

const score = (s: Lift) => (s.weightKg > 0 ? epley1RM(s.weightKg, s.reps) : s.reps)

/** Der beste Arbeitssatz der letzten `n` früheren Einheiten, älteste zuerst. `history` aufsteigend nach Zeit. */
export function trail(history: readonly SetRecord[], ignoreWorkoutId: number, n: number): SetRecord[] {
  const best = new Map<number, SetRecord>()
  for (const s of history) {
    if (s.warmup || s.workoutId === ignoreWorkoutId || s.reps <= 0) continue
    const old = best.get(s.workoutId)
    if (!old || score(s) > score(old)) best.set(s.workoutId, s)
  }
  return [...best.values()].slice(-n)
}

/** Was ist gegenüber dem letzten Mal mehr geworden? null = Niveau gehalten. */
export function gained(set: Lift, last: Lift | undefined): { weightKg: number } | { reps: number } | null {
  if (!last) return null
  if (set.weightKg > last.weightKg + 0.01) return { weightKg: set.weightKg - last.weightKg }
  if (Math.abs(set.weightKg - last.weightKg) <= 0.01 && set.reps > last.reps) return { reps: set.reps - last.reps }
  return null
}
