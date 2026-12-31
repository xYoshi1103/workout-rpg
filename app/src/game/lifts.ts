import { getExercise } from '../config/exercises'
import type { SetRecord } from '../db/types'

export type LiftUnit = 'kg' | 'reps' | 'sec' | 'km' | 'min'

/** Der beste Satz einer Einheit */
export interface LiftPoint {
  workoutId: number
  at: number
  value: number
  set: SetRecord
  /** Besser als in jeder früheren Einheit. Die erste legt nur den Vergleichswert fest. */
  record: boolean
}
export interface Lift {
  id: string
  unit: LiftUnit
  /** Älteste Einheit zuerst */
  days: LiftPoint[]
  /** Bester Wert je Einheit, älteste zuerst */
  points: number[]
  best: LiftPoint
  now: number
  /** Unterschied zur ersten Einheit, nie negativ */
  gain: number
  /** Bestwert gegenüber der ersten Einheit */
  bestGain: number
  lastAt: number
}

export const unitOf = (id: string): LiftUnit => {
  const e = getExercise(id)
  if (e.type === 'run') return e.minutesOnly ? 'min' : 'km'
  return e.timed ? 'sec' : e.bodyKg || e.startKg === 0 ? 'reps' : 'kg'
}
const valueOf = (s: SetRecord, u: LiftUnit) => (u === 'kg' ? s.weightKg : u === 'km' ? s.distanceKm ?? 0 : u === 'min' ? Math.round((s.durationSec ?? 0) / 60) : s.reps)
/** Entscheidet bei gleichem Wert: mehr Wiederholungen, mehr Zusatzgewicht oder weniger Zeit */
const tieOf = (s: SetRecord, u: LiftUnit) => (u === 'kg' ? s.reps : u === 'km' ? -(s.durationSec ?? Infinity) : u === 'min' ? 0 : s.weightKg)
const beats = (a: SetRecord, b: SetRecord, u: LiftUnit) => valueOf(a, u) > valueOf(b, u) || (valueOf(a, u) === valueOf(b, u) && tieOf(a, u) > tieOf(b, u))

/** Entwicklung jeder Übung seit `from` (ms). Die mit den meisten Einheiten zuerst. */
export function lifts(sets: readonly SetRecord[], from = 0): Lift[] {
  const byEx = new Map<string, Map<number, { at: number; set: SetRecord }>>()
  for (const s of sets) {
    const u = unitOf(s.exerciseId)
    if (s.warmup || s.loggedAt < from || valueOf(s, u) <= 0) continue
    const days = byEx.get(s.exerciseId) ?? new Map<number, { at: number; set: SetRecord }>()
    const old = days.get(s.workoutId)
    days.set(s.workoutId, { at: Math.max(old?.at ?? 0, s.loggedAt), set: old && !beats(s, old.set, u) ? old.set : s })
    byEx.set(s.exerciseId, days)
  }
  return [...byEx].map(([id, byDay]) => {
    const unit = unitOf(id)
    let best: LiftPoint | undefined
    const days = [...byDay].sort((a, b) => a[1].at - b[1].at).map(([workoutId, { at, set }]) => {
      const p: LiftPoint = { workoutId, at, value: valueOf(set, unit), set, record: !!best && beats(set, best.set, unit) }
      if (!best || p.record) best = p
      return p
    })
    const points = days.map((x) => x.value)
    const now = points[points.length - 1]
    return { id, unit, days, points, best: best!, now, gain: Math.max(0, now - points[0]), bestGain: best!.value - points[0], lastAt: days[days.length - 1].at }
  }).sort((a, b) => b.points.length - a.points.length || b.lastAt - a.lastAt)
}

/** Runde Werte für die Achse, höchstens vier Schritte. `whole`: keine halben Werte */
export function axis(values: readonly number[], whole = true): number[] {
  const lo = Math.min(...values), hi = Math.max(...values)
  for (const step of [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]) {
    if (whole && step < 1) continue
    let a = Math.floor(lo / step), b = Math.ceil(hi / step)
    // Luft, damit kein Punkt am Rand klebt
    if (b === hi / step) b++
    if (a === lo / step && a > 0) a--
    if (b - a <= 4) return Array.from({ length: b - a + 1 }, (_, k) => (a + k) * step)
  }
  return [0, hi]
}
