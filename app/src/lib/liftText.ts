import { getExercise } from '../config/exercises'
import type { SetRecord, Settings } from '../db/types'
import type { Lift, LiftUnit } from '../game/lifts'
import { fmt, formatClock, formatDistance, formatWeight, kmToDisplay, stepInKg, toDisplayWeight } from './format'

type Units = Pick<Settings, 'weightUnit' | 'distanceUnit'>

/** Zahl in der eingestellten Einheit */
export const shownValue = (u: LiftUnit, v: number, s: Units) => (u === 'kg' ? toDisplayWeight(v, s.weightUnit) : u === 'km' ? kmToDisplay(v, s.distanceUnit) : v)
export const unitText = (u: LiftUnit, s: Units) => (u === 'kg' ? s.weightUnit : u === 'km' ? s.distanceUnit : u === 'reps' ? 'Wdh.' : u === 'sec' ? 's' : 'min')
export const valueText = (u: LiftUnit, v: number, s: Units) => `${fmt(shownValue(u, v, s))} ${unitText(u, s)}`

/** Ein Satz in Worten, zum Beispiel „60 kg × 8“ */
export function setWords(x: Pick<SetRecord, 'exerciseId' | 'weightKg' | 'reps' | 'distanceKm' | 'durationSec'>, s: Units): string {
  if (x.distanceKm) return `${formatDistance(x.distanceKm, s.distanceUnit)}${x.durationSec ? ` in ${formatClock(x.durationSec)}` : ''}`
  if (x.durationSec) return `${Math.round(x.durationSec / 60)} min`
  const e = getExercise(x.exerciseId)
  const amount = e.timed ? `${x.reps} s` : String(x.reps)
  if (!x.weightKg) return e.timed ? amount : `${amount} Wdh.`
  return `${e.bodyKg ? '+' : ''}${formatWeight(x.weightKg, s.weightUnit)} × ${amount}`
}

/** Ab so vielen Wiederholungen ist mehr Gewicht der bessere nächste Schritt */
const HEAVIER_FROM = 12

/** Der kleinste Schritt über den Bestwert */
export function nextRecord(l: Lift, s: Units): string {
  const e = getExercise(l.id), x = l.best.set
  if (l.unit === 'km') return formatDistance(l.best.value + (s.distanceUnit === 'km' ? 0.5 : 0.402336), s.distanceUnit)
  if (l.unit === 'min') return `${l.best.value + 1} min`
  if (l.unit === 'kg' && x.reps >= HEAVIER_FROM && e.stepKg > 0) return formatWeight(x.weightKg + stepInKg(e.stepKg, s.weightUnit), s.weightUnit)
  return setWords({ ...x, reps: x.reps + (l.unit === 'sec' ? 5 : 1) }, s)
}

export const longDay = (at: number) => new Date(at).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' })
export const shortDay = (at: number) => new Date(at).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })
