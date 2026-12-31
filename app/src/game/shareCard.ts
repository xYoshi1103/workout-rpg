import type { DistanceUnit, WeightUnit } from '../db/types'
import { formatDistance, formatVolume } from '../lib/format'

export interface ShareInput {
  volumeKg: number
  km: number
  cardioMin: number
  sets: number
  seconds: number
  /** Woche im 10-Wochen-Programm */
  week?: number
}

export interface ShareFacts {
  big: string
  bigLabel: string
  stats: { value: string; label: string }[]
}

/** Was auf dem Workout-Bild steht. Die große Zahl ist das, was die Einheit ausgemacht hat. */
export function shareFacts(x: ShareInput, weight: WeightUnit, distance: DistanceUnit): ShareFacts {
  const split = (text: string) => ({ big: text.slice(0, text.indexOf(' ')), unit: text.slice(text.indexOf(' ') + 1) })
  const minutes = Math.max(1, Math.round(x.seconds / 60))
  let head: { big: string; bigLabel: string }
  if (x.volumeKg > 0) {
    const v = split(formatVolume(x.volumeKg, weight))
    head = { big: v.big, bigLabel: `${v.unit} bewegt` }
  } else if (x.km > 0) {
    const d = split(formatDistance(x.km, distance))
    head = { big: d.big, bigLabel: `${d.unit} gelaufen` }
  } else {
    head = { big: String(Math.round(x.cardioMin) || minutes), bigLabel: 'Minuten Training' }
  }
  return {
    ...head,
    stats: [
      ...(x.sets > 0 ? [{ value: String(x.sets), label: x.sets === 1 ? 'Satz' : 'Sätze' }] : []),
      { value: String(minutes), label: minutes === 1 ? 'Minute' : 'Minuten' },
      ...(x.week ? [{ value: String(x.week), label: 'Programmwoche' }] : []),
    ],
  }
}
