import type { SetRecord } from '../db/types'
import { strengthOf } from './chest'

/** Ein Bogen = ein Arbeitssatz (oder ein Lauf). Winkel in Grad, 0 = oben, im Uhrzeigersinn. */
export interface PrintSegment {
  /** Ring von innen nach außen, ein Ring je Übung */
  ring: number
  start: number
  sweep: number
  /** Dicke 0,3 bis 1: Leistung im Vergleich zu deiner Bestleistung bei dieser Übung */
  width: number
  group: string
  /** Leuchtkraft 0,3 bis 1: je näher am Limit, desto heller */
  effort: number
  pr: boolean
}

export interface Print {
  rings: number
  segments: PrintSegment[]
  /** Drehung des ganzen Bildes, aus der Workout-ID. So sieht jede Einheit anders aus. */
  rotation: number
}

/** Kleine, stabile Streuung: gleiche Eingabe, gleiches Ergebnis (kein Zufall). */
export function hash(n: number): number {
  let x = (n ^ 0x9e3779b9) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0
  return (x ^ (x >>> 16)) >>> 0
}

const GAP = 7
const MAX_RUN_KM = 10

/**
 * Macht aus den Sätzen eines Workouts ein einzigartiges Muster. Rein, ohne Zufall:
 * Jede Übung ist ein Ring, jeder Satz ein Bogen. Länge = Wiederholungen, Dicke = Gewicht im
 * Verhältnis zur Bestleistung, Leuchten = Anstrengung (wenig im Tank = hell).
 * `best` = beste `strengthOf`-Leistung je Übung über alle Zeit.
 */
export function buildPrint(
  workoutId: number,
  sets: readonly SetRecord[],
  best: Readonly<Record<string, number>>,
  groupOf: (exerciseId: string) => string,
): Print {
  const working = sets.filter((s) => !s.warmup).sort((a, b) => a.loggedAt - b.loggedAt || (a.id ?? 0) - (b.id ?? 0))
  const order: string[] = []
  for (const s of working) if (!order.includes(s.exerciseId)) order.push(s.exerciseId)

  const segments: PrintSegment[] = []
  order.forEach((exId, ring) => {
    const mine = working.filter((s) => s.exerciseId === exId)
    const offset = hash(workoutId * 31 + ring) % 360
    const group = groupOf(exId)
    const runs = mine.filter((s) => (s.distanceKm ?? 0) > 0)
    if (runs.length) {
      const km = runs.reduce((a, s) => a + (s.distanceKm ?? 0), 0)
      segments.push({ ring, start: offset, sweep: Math.max(40, Math.min(1, km / MAX_RUN_KM) * (360 - GAP)), width: 0.75, group, effort: 0.7, pr: runs.some((s) => !!s.prs?.length) })
      return
    }
    const totalReps = mine.reduce((a, s) => a + Math.max(1, s.reps), 0)
    const avail = 360 - GAP * mine.length
    let at = offset
    for (const s of mine) {
      const sweep = (avail * Math.max(1, s.reps)) / totalReps
      const intensity = best[exId] > 0 ? Math.min(1, strengthOf(s) / best[exId]) : 0.5
      segments.push({
        ring,
        start: at,
        sweep,
        width: 0.3 + 0.7 * intensity,
        group,
        effort: typeof s.rir === 'number' ? 1 - (0.7 * Math.min(s.rir, 4)) / 4 : 0.55,
        pr: !!s.prs?.length,
      })
      at += sweep + GAP
    }
  })
  return { rings: order.length, segments, rotation: hash(workoutId) % 360 }
}

/** Beste Leistung je Übung aus allen Arbeitssätzen. */
export function bestByExercise(sets: readonly SetRecord[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const s of sets) {
    if (s.warmup || (s.distanceKm ?? 0) > 0) continue
    out[s.exerciseId] = Math.max(out[s.exerciseId] ?? 0, strengthOf(s))
  }
  return out
}
