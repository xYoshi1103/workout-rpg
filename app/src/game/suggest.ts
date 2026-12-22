import { PROGRESSION, REP_RANGES } from '../config/balance'
import type { ExerciseType, Goal, SetRecord } from '../db/types'
import { epley1RM } from './strength'

export type SuggestionKind = 'more-weight' | 'more-reps' | 'hold' | 'less-weight'

export interface Suggestion {
  weightKg: number
  reps: number
  kind: SuggestionKind
}

type Logged = Pick<SetRecord, 'weightKg' | 'reps'> & { rir?: number }

/**
 * Doppelte Progression mit Anstrengung (Wiederholungen im Tank, RIR).
 * Erst Wiederholungen bis zum oberen Ende des Zielbereichs steigern, dann das Gewicht erhöhen.
 * Mit RIR passt sich der Vorschlag an:
 *  - bis ans Versagen gegangen (0 im Tank): nicht noch mehr draufpacken, Gewicht und Wiederholungen halten;
 *    liegt das unter dem Zielbereich, geht das Gewicht eine Stufe zurück.
 *  - sehr leicht (3 oder mehr im Tank): zwei Wiederholungen mehr statt einer.
 * `last` = Arbeitssätze der letzten Einheit mit dieser Übung.
 */
export function suggestNext(
  last: readonly Logged[],
  type: ExerciseType,
  goal: Goal,
  stepKg: number,
  timed = false,
): Suggestion | null {
  if (last.length === 0 || type === 'run') return null
  const weightKg = Math.max(...last.map((s) => s.weightKg))
  const top = last.filter((s) => s.weightKg === weightKg)
  const reps = Math.min(...top.map((s) => s.reps))
  const rirs = top.map((s) => s.rir).filter((r): r is number => typeof r === 'number')
  const hardest = rirs.length ? Math.min(...rirs) : null
  const easiest = rirs.length ? Math.max(...rirs) : null
  const inc = timed ? 5 : 1
  if (stepKg <= 0) {
    if (hardest === 0) return { weightKg, reps, kind: 'hold' }
    const bonus = easiest !== null && easiest >= PROGRESSION.easyRir ? inc : 0
    return { weightKg, reps: reps + inc + bonus, kind: 'more-reps' }
  }

  const [low, high] = REP_RANGES[goal][type]
  if (hardest === 0 && reps < low && weightKg - stepKg > 0) return { weightKg: weightKg - stepKg, reps: low, kind: 'less-weight' }
  if (reps >= high) return { weightKg: weightKg + stepKg, reps: low, kind: 'more-weight' }
  if (hardest === 0) return { weightKg, reps: Math.max(low, reps), kind: 'hold' }
  const bonus = easiest !== null && easiest >= PROGRESSION.easyRir ? 1 : 0
  return { weightKg, reps: Math.min(high, Math.max(low, reps + 1 + bonus)), kind: 'more-reps' }
}

/* ---------- Stillstand ---------- */

export interface SessionScore {
  workoutId: number
  score: number
}

/** Ein Wert je Einheit: bester geschätzter Maximalwert, bei Körpergewicht die beste Wiederholungszahl. */
export function sessionScores(history: readonly SetRecord[]): SessionScore[] {
  const byWorkout = new Map<number, number>()
  for (const s of history) {
    if (s.warmup) continue
    const v = s.weightKg > 0 ? epley1RM(s.weightKg, s.reps) : s.reps
    byWorkout.set(s.workoutId, Math.max(byWorkout.get(s.workoutId) ?? 0, v))
  }
  return [...byWorkout].map(([workoutId, score]) => ({ workoutId, score }))
}

export interface Stall {
  /** Einheiten in Folge ohne neue Bestleistung */
  sessions: number
}

/**
 * Stillstand: mehrere Einheiten in Folge ohne neue Bestleistung bei dieser Übung.
 * `history` aufsteigend nach Zeit, das laufende Workout (`ignoreWorkoutId`) zählt nicht mit.
 */
export function detectStall(history: readonly SetRecord[], ignoreWorkoutId?: number): Stall | null {
  const scores = sessionScores(history.filter((s) => s.workoutId !== ignoreWorkoutId)).map((x) => x.score)
  if (scores.length <= PROGRESSION.stallSessions) return null
  let best = 0
  let since = 0
  for (const v of scores) {
    if (v > best * (1 + PROGRESSION.stallTolerance)) {
      best = v
      since = 0
    } else since++
  }
  return since >= PROGRESSION.stallSessions ? { sessions: since } : null
}
