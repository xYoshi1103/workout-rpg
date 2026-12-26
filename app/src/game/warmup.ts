import { WARMUP } from '../config/balance'
import { getExercise } from '../config/exercises'
import { trainsOf } from '../config/muscles'

export interface WarmupStep {
  weightKg: number
  reps: number
}

/** Sind alle Hauptmuskeln der Übung durch schon trainierte Übungen warm? Dann braucht sie keine Aufwärmsätze. */
export function alreadyWarm(id: string, trained: Iterable<string>): boolean {
  const warm = new Set([...trained].flatMap((x) => trainsOf(getExercise(x)).main))
  const mains = trainsOf(getExercise(id)).main
  return mains.length > 0 && mains.every((m) => warm.has(m))
}

/**
 * Aufwärmplan aus dem Arbeitsgewicht: leichte Sätze mit sinkenden Wiederholungen, damit
 * der erste Arbeitssatz nicht kalt startet. Gewichte auf die Schrittweite der Übung gerundet.
 * Zu leichte Arbeitsgewichte bekommen keinen Plan.
 */
export function warmupPlan(workKg: number, stepKg: number): WarmupStep[] {
  if (workKg < WARMUP.minWorkKg || stepKg <= 0) return []
  const rows = workKg >= WARMUP.heavyFromKg ? WARMUP.heavy : WARMUP.light
  const out: WarmupStep[] = []
  for (const r of rows) {
    const w = Math.max(stepKg, Math.round((workKg * r.share) / stepKg) * stepKg)
    if (w >= workKg || (out.length && w <= out[out.length - 1].weightKg)) continue
    out.push({ weightKg: w, reps: r.reps })
  }
  return out
}
