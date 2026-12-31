import { getExercise } from '../config/exercises'
import type { SetRecord } from '../db/types'

export type LiftUnit = 'kg' | 'reps' | 'sec' | 'km' | 'min'
export interface Lift {
  id: string
  unit: LiftUnit
  /** Bester Wert je Einheit, älteste zuerst */
  points: number[]
  now: number
  /** Unterschied zur ersten Einheit, nie negativ */
  gain: number
  lastAt: number
}

const unitOf = (id: string): LiftUnit => {
  const e = getExercise(id)
  if (e.type === 'run') return e.minutesOnly ? 'min' : 'km'
  return e.timed ? 'sec' : e.bodyKg || e.startKg === 0 ? 'reps' : 'kg'
}
const valueOf = (s: SetRecord, u: LiftUnit) => (u === 'kg' ? s.weightKg : u === 'km' ? s.distanceKm ?? 0 : u === 'min' ? Math.round((s.durationSec ?? 0) / 60) : s.reps)

/** Entwicklung jeder Übung seit `from` (ms). Die mit den meisten Einheiten zuerst. */
export function lifts(sets: readonly SetRecord[], from = 0): Lift[] {
  const byEx = new Map<string, Map<number, { at: number; v: number }>>()
  for (const s of sets) {
    if (s.warmup || s.loggedAt < from) continue
    const v = valueOf(s, unitOf(s.exerciseId))
    if (v <= 0) continue
    const days = byEx.get(s.exerciseId) ?? new Map<number, { at: number; v: number }>()
    const old = days.get(s.workoutId)
    days.set(s.workoutId, { at: Math.max(old?.at ?? 0, s.loggedAt), v: Math.max(old?.v ?? 0, v) })
    byEx.set(s.exerciseId, days)
  }
  return [...byEx].map(([id, days]) => {
    const list = [...days.values()].sort((a, b) => a.at - b.at)
    const points = list.map((x) => x.v)
    const now = points[points.length - 1]
    return { id, unit: unitOf(id), points, now, gain: Math.max(0, now - points[0]), lastAt: list[list.length - 1].at }
  }).sort((a, b) => b.points.length - a.points.length || b.lastAt - a.lastAt)
}
