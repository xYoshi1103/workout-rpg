import { GOALS } from '../config/engagement'
import type { SetRecord } from '../db/types'

export interface GoalDef {
  /** Gewicht zum Zeitpunkt des Anlegens */
  startKg: number
  targetKg: number
}

/** Schwerstes Arbeitsgewicht (kg, mindestens eine Wiederholung). Optional nur Sätze vor `before` (ms). */
export function bestWeight(sets: readonly SetRecord[], exerciseId: string, before = Infinity): number {
  let best = 0
  for (const s of sets) {
    if (s.exerciseId !== exerciseId || s.warmup || s.reps < 1 || s.loggedAt >= before) continue
    best = Math.max(best, s.weightKg)
  }
  return best
}

const roundTo = (x: number, step: number) => Math.round(x / step) * step

/** Etappen vom Start zum Ziel. Gerundet, aufsteigend, ohne Dopplungen, die letzte ist das Ziel. */
export function goalMarks(g: GoalDef): number[] {
  const out: number[] = []
  for (let i = 1; i <= GOALS.marks; i++) {
    const raw = g.startKg + ((g.targetKg - g.startKg) * i) / GOALS.marks
    const v = i === GOALS.marks ? g.targetKg : roundTo(raw, GOALS.roundKg)
    if (v > (out.at(-1) ?? g.startKg) && v <= g.targetKg) out.push(v)
  }
  if (out.at(-1) !== g.targetKg) out.push(g.targetKg)
  return out
}

export interface GoalState {
  best: number
  marks: number[]
  /** Wie viele Etappen schon erreicht sind */
  reached: number
  /** Nächste Etappe, null = Ziel erreicht */
  next: number | null
  /** 0 bis 1, vom Start zum Ziel */
  share: number
  done: boolean
}

export function goalState(g: GoalDef, best: number): GoalState {
  const marks = goalMarks(g)
  const reached = marks.filter((m) => best >= m).length
  const span = Math.max(1e-9, g.targetKg - g.startKg)
  return {
    best, marks, reached,
    next: marks[reached] ?? null,
    share: Math.min(1, Math.max(0, (best - g.startKg) / span)),
    done: reached >= marks.length,
  }
}
