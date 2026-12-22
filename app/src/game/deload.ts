import { DELOAD } from '../config/balance'
import type { WeekPoint } from './charts'

export interface DeloadInput {
  /** Wochen (älteste zuerst); die letzte ist die laufende und zählt nicht mit */
  weeks: readonly WeekPoint[]
  /** Pro Übung die besten Werte je Einheit (aufsteigend), nur Grundübungen mit Gewicht */
  lifts: Readonly<Record<string, readonly number[]>>
  today: number
  /** Hinweis bis zu diesem Tag ausgeblendet */
  snoozedUntil?: number
  /** Sätze der letzten Tage mit Anstrengungsangabe: wie viele insgesamt, wie viele bis ans Versagen */
  effort?: { rated: number; failed: number }
  /** Grundübungen, die seit mehreren Einheiten keine Bestleistung mehr bringen */
  stalledLifts?: number
}

export interface DeloadAdvice {
  suggest: boolean
  reasons: string[]
}

/**
 * Deload-Hinweis. Er ist nur ein Vorschlag und löst nie Zwang oder Strafen aus.
 * A) Lange Dauerbelastung: viele volle Wochen in Folge, nie eine leichte Woche.
 * B) Leistungsdelle: mehrere Grundübungen sind spürbar unter ihren eigenen Schnitt gefallen.
 */
export function deloadAdvice(input: DeloadInput): DeloadAdvice {
  const none: DeloadAdvice = { suggest: false, reasons: [] }
  if (input.snoozedUntil != null && input.today <= input.snoozedUntil) return none
  const reasons: string[] = []

  const done = input.weeks.slice(0, -1)
  const recent = done.slice(-DELOAD.weeksBeforeHint)
  if (recent.length === DELOAD.weeksBeforeHint && recent.every((w) => w.workouts > 0)) {
    const avg = recent.reduce((a, w) => a + w.volumeKg, 0) / recent.length
    const hadLightWeek = recent.some((w) => w.volumeKg < avg * DELOAD.lightWeekShare)
    if (!hadLightWeek) reasons.push(`${DELOAD.weeksBeforeHint} Wochen am Stück ohne leichte Woche`)
  }

  let dropped = 0
  for (const vals of Object.values(input.lifts)) {
    if (vals.length < DELOAD.minSessions) continue
    const last = vals.slice(-DELOAD.recentSessions)
    const before = vals.slice(-(DELOAD.recentSessions + DELOAD.baselineSessions), -DELOAD.recentSessions)
    if (before.length < DELOAD.baselineSessions) continue
    const avg = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
    if (avg(last) < avg(before) * (1 - DELOAD.dropShare)) dropped++
  }
  if (dropped >= DELOAD.minDroppedLifts) reasons.push(`${dropped} Grundübungen liegen unter deinem Schnitt`)

  const e = input.effort
  if (e && e.rated >= DELOAD.failureMinRated && e.failed / e.rated >= DELOAD.failureShare) {
    reasons.push('Viele Sätze gingen bis ans Versagen')
  }
  if ((input.stalledLifts ?? 0) >= DELOAD.minStalledLifts) reasons.push(`${input.stalledLifts} Übungen stagnieren`)

  return { suggest: reasons.length > 0, reasons }
}

export interface DeloadTarget {
  weightKg: number
  reps: number
}

/**
 * Ziel für die leichte Woche: der schwerste Arbeitssatz der letzten Einheit mit `share` des Gewichts,
 * gleiche Wiederholungen, auf die Schrittweite gerundet. Ohne Gewicht (Körpergewicht) kein Ziel.
 */
export function deloadTarget(
  last: ReadonlyArray<{ weightKg: number; reps: number }>, stepKg: number, share: number,
): DeloadTarget | null {
  const top = last.reduce<{ weightKg: number; reps: number } | null>((a, s) => (!a || s.weightKg > a.weightKg ? s : a), null)
  if (!top || top.weightKg <= 0) return null
  const step = stepKg > 0 ? stepKg : 0.5
  return { weightKg: Math.max(step, Math.round((top.weightKg * share) / step) * step), reps: top.reps }
}

/** Liegt der Tag in einer leichten Woche? */
export const inDeload = (deloads: ReadonlyArray<{ from: number; to: number }> | undefined, day: number): boolean =>
  (deloads ?? []).some((d) => day >= d.from && day <= d.to)
