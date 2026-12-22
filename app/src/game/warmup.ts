import { WARMUP } from '../config/balance'

export interface WarmupStep {
  weightKg: number
  reps: number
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
