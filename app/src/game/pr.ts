import { PR } from '../config/balance'
import type { PrType, SetRecord } from '../db/types'
import { epley1RM, paceSecPerKm } from './strength'

export interface PersonalRecord {
  type: PrType
  /** Gewicht/1RM in kg, Wiederholungen, km oder Sekunden pro km (Pace) */
  value: number
  previous: number
}

type SetLike = Pick<SetRecord, 'workoutId' | 'warmup' | 'weightKg' | 'reps' | 'distanceKm' | 'durationSec'>

const EPS = 0.01
const max = (xs: number[]) => xs.reduce((a, b) => Math.max(a, b), 0)
const oneRm = (s: SetLike) => (s.reps <= PR.maxRepsFor1RM ? epley1RM(s.weightKg, s.reps) : 0)

/**
 * Rekorde eines Satzes gegenüber allen früheren Sätzen derselben Übung.
 * Das erste Workout mit einer Übung legt nur die Vergleichswerte fest.
 * use1RM = false bei Körpergewichtsübungen (Zusatzgewicht allein ergibt kein sinnvolles 1RM).
 * Reihenfolge = Wichtigkeit für die Anzeige.
 */
export function detectPRs(earlier: readonly SetLike[], set: SetLike, use1RM = true): PersonalRecord[] {
  if (set.warmup) return []
  const prev = earlier.filter((x) => !x.warmup)
  if (!prev.some((x) => x.workoutId !== set.workoutId)) return []
  const out: PersonalRecord[] = []

  if (set.distanceKm) {
    const km = set.distanceKm
    const runs = prev.filter((x) => x.distanceKm)
    const longest = max(runs.map((x) => x.distanceKm!))
    if (longest > 0 && km > longest + EPS) out.push({ type: 'distance', value: km, previous: longest })
    const comparable = runs.filter((x) => x.distanceKm! >= km - EPS && x.durationSec)
    if (km >= PR.minKmForPace && set.durationSec && comparable.length) {
      const best = Math.min(...comparable.map((x) => paceSecPerKm(x.durationSec!, x.distanceKm!)))
      const pace = paceSecPerKm(set.durationSec, km)
      if (pace < best - 0.5) out.push({ type: 'pace', value: pace, previous: best })
    }
    return out
  }

  const topWeight = max(prev.map((x) => x.weightKg))
  if (topWeight > 0 && set.weightKg > topWeight + EPS) {
    out.push({ type: 'weight', value: set.weightKg, previous: topWeight })
  }
  const topRm = max(prev.map(oneRm))
  if (use1RM && topRm > 0 && oneRm(set) > topRm + EPS) out.push({ type: 'oneRm', value: oneRm(set), previous: topRm })

  const sameOrHeavier = prev.filter((x) => x.weightKg >= set.weightKg - EPS)
  const topReps = max(sameOrHeavier.map((x) => x.reps))
  if (topReps > 0 && set.reps > topReps && set.weightKg >= topWeight * PR.minWeightShareForReps) {
    out.push({ type: 'reps', value: set.reps, previous: topReps })
  }
  return out
}

/** Nur Optik, ohne Einfluss auf XP. */
export function prRarity(pr: PersonalRecord): 'Selten' | 'Episch' | 'Legendär' {
  const pct = (Math.abs(pr.value - pr.previous) / pr.previous) * 100
  return pct >= PR.legendaryPct ? 'Legendär' : pct >= PR.epicPct ? 'Episch' : 'Selten'
}
