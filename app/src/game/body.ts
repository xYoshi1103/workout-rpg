import type { BodyRecord } from '../db/types'

export type BodyKind = 'weight' | 'waist'
export interface BodyPoint { day: number; value: number }

/** Grenzen gegen Tippfehler, in kg und cm */
export const BODY_RANGE: Record<BodyKind, readonly [number, number]> = { weight: [30, 300], waist: [40, 200] }

const valueOf = (r: BodyRecord, kind: BodyKind) => (kind === 'weight' ? r.weightKg : r.waistCm)

/** Alle Werte einer Art, älteste zuerst */
export const bodyPoints = (list: readonly BodyRecord[], kind: BodyKind): BodyPoint[] =>
  list.flatMap((r) => { const value = valueOf(r, kind); return value ? [{ day: r.day, value }] : [] }).sort((a, b) => a.day - b.day)

/** Breite der Glättung in Tagen */
const SMOOTH = 5
/** Ruhige Linie: jeder Wert gemittelt mit seinen Nachbarn, nahe Tage zählen mehr */
export const trend = (points: readonly BodyPoint[]): number[] =>
  points.map((p) => {
    let sum = 0, weight = 0
    for (const o of points) {
      const w = Math.exp(-0.5 * ((o.day - p.day) / SMOOTH) ** 2)
      sum += o.value * w
      weight += w
    }
    return sum / weight
  })

/** Wert an einem Tag: der Trend der nächsten Messung, höchstens `reach` Tage entfernt */
export function valueNear(points: readonly BodyPoint[], day: number, reach = 7): number | null {
  const line = trend(points)
  let best = -1
  points.forEach((p, k) => { if (Math.abs(p.day - day) <= reach && (best < 0 || Math.abs(p.day - day) < Math.abs(points[best].day - day))) best = k })
  return best < 0 ? null : line[best]
}

export const BODY_NOTE = {
  /** So viele Tage müssen zwischen den Messungen liegen */
  days: 21,
  /** Gewicht gilt als gleich geblieben (Anteil) */
  same: 0.012,
  /** Deutliche Änderung am Bauch in cm */
  waist: 1,
} as const

export type BodyNote = 'leaner' | 'muscle' | null
/**
 * Was die Waage allein nicht zeigt. `leaner`: Gewicht gleich, Bauch schmaler. `muscle`: Gewicht mehr, Bauch gleich.
 * Alles andere bleibt unkommentiert, die App bewertet deinen Körper nicht.
 */
export function bodyNote(list: readonly BodyRecord[]): { kind: BodyNote; waistCm: number; weightKg: number } {
  const w = bodyPoints(list, 'weight'), b = bodyPoints(list, 'waist')
  const none = { kind: null, waistCm: 0, weightKg: 0 }
  const from = Math.max(w[0]?.day ?? Infinity, b[0]?.day ?? Infinity), to = Math.min(w[w.length - 1]?.day ?? 0, b[b.length - 1]?.day ?? 0)
  if (!(to - from >= BODY_NOTE.days)) return none
  const w0 = valueNear(w, from), w1 = valueNear(w, to), b0 = valueNear(b, from), b1 = valueNear(b, to)
  if (w0 == null || w1 == null || b0 == null || b1 == null) return none
  const weightKg = w1 - w0, waistCm = b1 - b0, still = Math.abs(weightKg) <= w0 * BODY_NOTE.same
  const kind: BodyNote = still && waistCm <= -BODY_NOTE.waist ? 'leaner' : !still && weightKg > 0 && waistCm < BODY_NOTE.waist / 2 ? 'muscle' : null
  return { kind, waistCm, weightKg }
}

/** Liest „74,8“ oder „74.8“. null = leer oder keine Zahl */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(',', '.')
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null
}
