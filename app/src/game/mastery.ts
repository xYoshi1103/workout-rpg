import { MASTERY, MASTERY_TIERS } from '../config/engagement'
import type { SetRecord } from '../db/types'

/** Punkte einer Übung: Arbeitssätze plus Rekorde. Aufwärmsätze zählen nicht. */
export function masteryPoints(sets: readonly SetRecord[]): number {
  let p = 0
  for (const s of sets) {
    if (s.warmup) continue
    p += MASTERY.perWorkingSet + (s.prs?.length ? MASTERY.perRecord : 0)
  }
  return p
}

export const levelPoints = (level: number) => MASTERY.base * level * level

export function masteryLevel(points: number): number {
  return Math.min(MASTERY.maxLevel, Math.floor(Math.sqrt(points / MASTERY.base)))
}

/** Rangname der Stufe, z. B. "Silber". Leer unter Stufe 5. */
export function masteryTier(level: number): string {
  return [...MASTERY_TIERS].reverse().find((t) => level >= t.level)?.name ?? ''
}

export interface Mastery {
  exerciseId: string
  points: number
  level: number
  tier: string
  /** 0 bis 1 zur nächsten Stufe (1 auf der Höchststufe) */
  share: number
  sets: number
}

export function masteryOf(exerciseId: string, sets: readonly SetRecord[]): Mastery {
  const mine = sets.filter((s) => s.exerciseId === exerciseId)
  const points = masteryPoints(mine)
  const level = masteryLevel(points)
  const lo = levelPoints(level)
  const hi = levelPoints(level + 1)
  return {
    exerciseId, points, level, tier: masteryTier(level), sets: mine.filter((s) => !s.warmup).length,
    share: level >= MASTERY.maxLevel ? 1 : Math.min(1, (points - lo) / (hi - lo)),
  }
}

/** Alle Übungen mit mindestens einem Arbeitssatz, höchste Stufe zuerst. */
export function allMastery(sets: readonly SetRecord[]): Mastery[] {
  const ids = [...new Set(sets.filter((s) => !s.warmup).map((s) => s.exerciseId))]
  return ids.map((id) => masteryOf(id, sets)).sort((a, b) => b.points - a.points)
}
