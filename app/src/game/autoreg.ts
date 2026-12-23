import { AUTOREG, REP_RANGES } from '../config/balance'
import type { ExerciseType, Goal } from '../db/types'
import { epley1RM } from './strength'

export interface AdjustInput {
  /** Der Satz, nach dem angepasst wird */
  set: { weightKg: number; reps: number; rir?: number }
  type: ExerciseType
  goal: Goal
  stepKg: number
  /** Angepeilte Wiederholungen im Tank */
  targetRir: number
  /** Bewegtes Körpergewicht (Klimmzüge, Dips) */
  bodyKg?: number
  timed?: boolean
}

export interface Adjustment {
  weightKg: number
  reps: number
  kind: 'up' | 'down' | 'same'
}

/**
 * Passt den nächsten Satz an den letzten an. Aus Wiederholungen plus Tank ergibt sich, was heute geht.
 * Das Gewicht bleibt, solange das Tank-Ziel im Wiederholungsbereich erreichbar ist. Sonst, oder wenn
 * der Satz viel zu leicht war, geht es stufenweise hoch oder runter, höchstens um AUTOREG.maxShift (aber immer mindestens eine Stufe).
 * null = keine Aussage möglich, dann bleibt alles, wie es ist.
 */
export function adjustNext(i: AdjustInput): Adjustment | null {
  if (i.type === 'run' || i.timed || i.set.reps <= 0) return null
  const { weightKg, reps } = i.set
  const [low, high] = REP_RANGES[i.goal][i.type]
  // Ohne Tank-Angabe ist nur eines sicher: zu wenige Wiederholungen heißt zu schwer.
  const rir = i.set.rir ?? (reps < low ? 0 : null)
  if (rir === null) return null

  const body = i.bodyKg ?? 0
  const possible = reps + rir - i.targetRir
  const max = epley1RM(weightKg + body, reps + rir)
  const repsAt = (kg: number) => Math.floor((max / (kg + body) - 1) * 30 - i.targetRir + 1e-6)
  const clamp = (r: number) => Math.min(high, Math.max(low, r))
  const same: Adjustment = { weightKg, reps: clamp(possible), kind: 'same' }
  if (i.stepKg <= 0 || weightKg + body <= 0) return { ...same, reps: Math.max(1, possible) }

  const steps = Math.max(1, Math.floor(((weightKg + body) * AUTOREG.maxShift) / i.stepKg + 1e-6))
  if (possible > high || rir - i.targetRir >= AUTOREG.tooEasy) {
    // Mehr Gewicht bei möglichst gleichen Wiederholungen
    const keep = possible > high ? low : clamp(reps)
    let kg = weightKg
    for (let n = 1; n <= steps && repsAt(weightKg + n * i.stepKg) >= keep; n++) kg = weightKg + n * i.stepKg
    return kg > weightKg ? { weightKg: kg, reps: clamp(repsAt(kg)), kind: 'up' } : same
  }
  // Eine Wiederholung Spielraum, damit das Gewicht nicht ständig springt. Nach dem Versagen gilt er nicht.
  if (possible < low && (rir === 0 || possible < low - 1)) {
    let kg = weightKg
    for (let n = 1; n <= steps && repsAt(kg) < low; n++) {
      const next = weightKg - n * i.stepKg
      if (next < 0 || next + body <= 0) break
      kg = next
    }
    return kg < weightKg ? { weightKg: kg, reps: clamp(repsAt(kg)), kind: 'down' } : { ...same, reps: Math.max(1, possible) }
  }
  return same
}

/**
 * Startvorschlag in einer Aufbauwoche: der normale Vorschlag, aber so, dass das Tank-Ziel der Woche passt.
 * Ohne Tank-Angaben aus der letzten Einheit bleibt der normale Vorschlag.
 */
export function fitToTank<T extends { weightKg: number; reps: number }>(
  next: T, last: ReadonlyArray<{ weightKg: number; reps: number; rir?: number }>, i: Omit<AdjustInput, 'set'>,
): (T | { weightKg: number; reps: number }) {
  const top = Math.max(...last.map((s) => s.weightKg))
  const hard = last.filter((s) => s.weightKg === top && typeof s.rir === 'number').sort((a, b) => a.reps + a.rir! - (b.reps + b.rir!))[0]
  if (!hard) return next
  // Was mit dem vorgeschlagenen Gewicht heute im Tank bliebe, eine Wiederholung Fortschritt eingerechnet
  const body = i.bodyKg ?? 0
  if (next.weightKg + body <= 0) return next
  const max = epley1RM(top + body, hard.reps + hard.rir! + 1)
  const rir = Math.floor((max / (next.weightKg + body) - 1) * 30 + 1e-6) - next.reps
  if (rir >= i.targetRir) return next
  const a = adjustNext({ ...i, set: { weightKg: next.weightKg, reps: Math.max(1, next.reps + Math.min(0, rir)), rir: Math.max(0, rir) } })
  return a && a.kind !== 'up' ? { weightKg: a.weightKg, reps: a.reps } : next
}
