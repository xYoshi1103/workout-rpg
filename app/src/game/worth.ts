import { BASE_DAYS_PER_WEEK, LIMITS } from '../config/balance'
import type { PlanEntry, SetRecord } from '../db/types'
import { isEndurance } from './strength'

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/**
 * Wie viel ist ein freies Workout wert? Jede Woche hat ein festes Budget, geteilt durch die Trainingstage.
 * Ist es verbraucht, zählt ein weiteres Workout kaum noch: Mehr trainieren lohnt sich im Spiel nie.
 */
export function sessionBudget(daysPerWeek: number, usedShare: number): { share: number; factor: number } {
  const share = 1 / clamp(daysPerWeek, 1, 7)
  const full = clamp(1 - usedShare, 0, share)
  return { share, factor: (full + (share - full) * LIMITS.overLimitFactor) * BASE_DAYS_PER_WEEK }
}

/** Trainingstage, die an diesem Tag galten. Planänderungen wirken nie rückwirkend. */
export function planOn(plan: readonly PlanEntry[], day: number): number[] {
  let cur = plan[0]?.trainingDays ?? []
  for (const p of plan) if (p.day <= day) cur = p.trainingDays
  return cur
}

/** Zählt als echtes Training: genug Sätze oder genug Ausdauer */
export function workoutCounts(sets: ReadonlyArray<Pick<SetRecord, 'warmup' | 'weightKg' | 'reps' | 'distanceKm' | 'durationSec'>>): boolean {
  const lifting = sets.filter((s) => !s.warmup && !isEndurance(s)).length
  const runMin = sets.reduce((a, s) => a + (isEndurance(s) ? (s.durationSec ?? 0) / 60 : 0), 0)
  return lifting >= LIMITS.minSetsForWorkout || runMin >= LIMITS.minRunMinutesForWorkout
}
