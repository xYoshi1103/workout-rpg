import type { QuestUnit } from '../game/quests'
import type { Settings } from '../db/types'
import { fmt, fmtInt, formatDistance, formatVolume } from './format'

type Units = Pick<Settings, 'weightUnit' | 'distanceUnit'>

/** Wert mit Einheit, z. B. "8 Tonnen", "5 km", "4 Einheiten". */
export function fmtQuestValue(unit: QuestUnit, v: number, u: Units): string {
  if (unit === 'volume') return formatVolume(v, u.weightUnit)
  if (unit === 'km') return formatDistance(v, u.distanceUnit)
  if (unit === 'count') return fmtInt(v)
  return `${fmtInt(v)} ${Math.round(v) === 1 ? 'Einheit' : 'Einheiten'}`
}

/** Fortschrittswert ohne Einheit, falls das Ziel sie daneben trägt. */
export function fmtQuestProgress(unit: QuestUnit, v: number, u: Units): string {
  if (unit === 'volume') return u.weightUnit === 'kg' ? fmt(v / 1000) : fmtInt(v / 0.45359237)
  if (unit === 'km') return u.distanceUnit === 'km' ? fmt(v) : fmt(v / 1.609344)
  return fmtInt(v)
}

export function questTitle(q: { title: string; unit: QuestUnit; target: number }, u: Units): string {
  return q.title.replace('{target}', fmtQuestValue(q.unit, q.target, u))
}

export const KIND_LABEL = { daily: 'Tages-Quest', weekly: 'Wochen-Quest', monthly: 'Monats-Quest', boss: 'Monats-Boss', season: 'Saison-Quest' } as const
