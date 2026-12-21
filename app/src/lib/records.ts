import type { Settings } from '../db/types'
import type { PersonalRecord } from '../game/pr'
import { fmt, formatPace, kmToDisplay, toDisplayWeight } from './format'

type Units = Pick<Settings, 'weightUnit' | 'distanceUnit'>

export interface RecordText {
  label: string
  unit: string
  /** Formatiert einen Zwischenwert beim Hochzählen */
  format: (v: number) => string
  diff: string
}

export function recordText(pr: PersonalRecord, u: Units, timed = false): RecordText {
  switch (pr.type) {
    case 'weight':
    case 'oneRm': {
      const w = (v: number) => toDisplayWeight(v, u.weightUnit)
      return {
        label: pr.type === 'weight' ? 'Höchstes Gewicht' : 'Geschätztes 1RM',
        unit: u.weightUnit,
        format: (v) => fmt(w(v)),
        diff: `+${fmt(w(pr.value) - w(pr.previous))} ${u.weightUnit} zum alten Rekord`,
      }
    }
    case 'reps':
      return {
        label: timed ? 'Längste Haltezeit' : 'Meiste Wiederholungen',
        unit: timed ? 's' : 'Wdh.',
        format: (v) => String(Math.round(v)),
        diff: `+${pr.value - pr.previous} ${timed ? 'Sekunden' : pr.value - pr.previous === 1 ? 'Wiederholung' : 'Wiederholungen'} zum alten Rekord`,
      }
    case 'distance': {
      const d = (v: number) => kmToDisplay(v, u.distanceUnit)
      return {
        label: 'Längster Lauf',
        unit: u.distanceUnit,
        format: (v) => fmt(d(v)),
        diff: `+${fmt(d(pr.value) - d(pr.previous))} ${u.distanceUnit} zum alten Rekord`,
      }
    }
    case 'pace':
      return {
        label: 'Schnellste Pace',
        unit: `/${u.distanceUnit}`,
        format: (v) => formatPace(v, u.distanceUnit).split(' ')[0],
        diff: `Bisher ${formatPace(pr.previous, u.distanceUnit)}`,
      }
  }
}
