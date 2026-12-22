import { VOLUME } from '../config/balance'
import { getExercise } from '../config/exercises'
import type { Goal, SetRecord } from '../db/types'
import { dayNumber } from '../lib/date'

export type VolumeGroup = (typeof VOLUME.groups)[number]['id']
export type VolumeStatus = 'low' | 'ok' | 'high'

export interface GroupVolume {
  id: VolumeGroup
  label: string
  /** Harte Arbeitssätze im Zeitraum */
  sets: number
  /** Zielbereich je Woche, nach Ziel angepasst */
  band: readonly [number, number]
  status: VolumeStatus
}

/** Ein harter Satz: Arbeitssatz mit höchstens 3 Wiederholungen im Tank (oder ohne Angabe). */
export const isHardSet = (s: Pick<SetRecord, 'warmup' | 'rir' | 'exerciseId'>): boolean => {
  if (s.warmup || getExercise(s.exerciseId).type === 'run') return false
  return s.rir === undefined || s.rir <= VOLUME.maxHardRir
}

export function bandFor(group: VolumeGroup, goal: Goal): readonly [number, number] {
  const g = VOLUME.groups.find((x) => x.id === group)!
  const f = VOLUME.goalFactor[goal]
  return [Math.round(g.band[0] * f), Math.round(g.band[1] * f)]
}

export const statusOf = (sets: number, band: readonly [number, number]): VolumeStatus =>
  sets < band[0] ? 'low' : sets > band[1] ? 'high' : 'ok'

/** Harte Sätze je Muskelgruppe in den Tagen [start, end). */
export function weeklyVolume(sets: readonly SetRecord[], start: number, end: number, goal: Goal): GroupVolume[] {
  const count = new Map<string, number>()
  for (const s of sets) {
    if (!isHardSet(s)) continue
    const day = dayNumber(s.loggedAt)
    if (day < start || day >= end) continue
    const group = getExercise(s.exerciseId).group
    count.set(group, (count.get(group) ?? 0) + 1)
  }
  return VOLUME.groups.map((g) => {
    const n = count.get(g.id) ?? 0
    const band = bandFor(g.id, goal)
    return { id: g.id, label: g.id, sets: n, band, status: statusOf(n, band) }
  })
}
