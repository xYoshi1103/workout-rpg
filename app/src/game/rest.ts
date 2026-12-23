import { REST_RULES as R } from '../config/balance'

export interface RestAdvice {
  sec: number
  /** Kurzer Grund für die Anzeige */
  note: string
}

/**
 * Empfohlene Pause nach einem Satz. Basis = deine Einstellung für den Übungstyp.
 * Schwere Sätze und Sätze nah am Versagen brauchen mehr Erholung, leichte Sätze mit
 * vielen Wiederholungen weniger. Aufwärmsätze bleiben kurz.
 */
export function recommendedRest(i: { baseSec: number; reps: number; rir?: number | null; warmup: boolean; timed?: boolean; factor?: number }): RestAdvice {
  const round = (x: number) => Math.min(R.maxSec, Math.max(R.minSec, Math.round(x / R.roundSec) * R.roundSec))
  if (i.warmup) return { sec: Math.min(i.baseSec, R.warmupMaxSec), note: 'kurz, nur Aufwärmen' }
  let f = i.factor ?? 1
  const why: string[] = []
  if (!i.timed && i.reps <= R.heavyMaxReps) {
    f *= R.heavyFactor
    why.push('schwerer Satz')
  } else if (!i.timed && i.reps >= R.lightMinReps) {
    f *= R.lightFactor
    why.push('viele Wiederholungen')
  }
  if (i.rir === 0) {
    f *= R.failureFactor
    why.push('bis ans Limit')
  } else if (i.rir === 1) {
    f *= R.nearFactor
    why.push('knapp am Limit')
  }
  return { sec: round(i.baseSec * f), note: why.length ? why.join(', ') : 'Standard' }
}
