import { SPLITS } from '../config/defaults'
import type { Settings } from '../db/types'

type PlanInput = Pick<Settings, 'focus' | 'split'> & {
  customSessions: readonly string[]
  trainingDays: readonly number[]
}

/** Reihenfolge der Einheiten, die sich ueber die Trainingstage dreht. */
export function sessionRotation(s: PlanInput): string[] {
  let base: string[]
  if (s.focus === 'run') return ['Lauf']
  if (s.split === 'custom') {
    base = s.customSessions.map((n) => n.trim()).filter(Boolean)
    if (base.length === 0) base = ['Training']
  } else {
    base = SPLITS.find((x) => x.id === s.split)?.sessions ?? ['Training']
  }
  return s.focus === 'both' ? [...base, 'Lauf'] : base
}

/** Wochentag mit Montag = 0. */
export function weekdayIndex(d: Date): number {
  return (d.getDay() + 6) % 7
}

// Montag, 1.1.2024: fester Anker, damit die Rotation fuer jedes Datum reproduzierbar ist.
const EPOCH_UTC = Date.UTC(2024, 0, 1)

export interface PlannedDay {
  isTrainingDay: boolean
  session: string | null
}

export function plannedSessionFor(date: Date, s: PlanInput): PlannedDay {
  const days = [...s.trainingDays].sort((a, b) => a - b)
  const pos = days.indexOf(weekdayIndex(date))
  if (pos < 0) return { isTrainingDay: false, session: null }
  const dayNo = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - EPOCH_UTC) / 86400000)
  const week = Math.floor(dayNo / 7)
  const rotation = sessionRotation(s)
  const idx = week * days.length + pos
  return { isTrainingDay: true, session: rotation[((idx % rotation.length) + rotation.length) % rotation.length] }
}
