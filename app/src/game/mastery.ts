import { CARD_PRESTIGE, MASTERY, MASTERY_TIERS } from '../config/engagement'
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

/** Rangname der Stufe, z. B. "Silver". Leer unter Stufe 5. */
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
  /** Sterne durch Prestige */
  stars: number
}

export type CardResets = Readonly<Record<string, readonly number[]>>

export function masteryOf(exerciseId: string, sets: readonly SetRecord[], resets: CardResets = {}): Mastery {
  const mine = sets.filter((s) => s.exerciseId === exerciseId)
  const done = resets[exerciseId] ?? []
  // Nach einem Prestige zählt nur, was seitdem dazugekommen ist
  const points = Math.max(0, masteryPoints(mine) - (done.at(-1) ?? 0))
  const level = masteryLevel(points)
  const lo = levelPoints(level)
  const hi = levelPoints(level + 1)
  return {
    exerciseId, points, level, tier: masteryTier(level), stars: done.length, sets: mine.filter((s) => !s.warmup).length,
    share: level >= MASTERY.maxLevel ? 1 : Math.min(1, (points - lo) / (hi - lo)),
  }
}

/** Alle Übungen mit mindestens einem Arbeitssatz, meiste Sterne und höchste Stufe zuerst. */
export function allMastery(sets: readonly SetRecord[], resets: CardResets = {}): Mastery[] {
  const ids = [...new Set(sets.filter((s) => !s.warmup).map((s) => s.exerciseId))]
  return ids.map((id) => masteryOf(id, sets, resets)).sort((a, b) => b.stars - a.stars || b.points - a.points)
}

/** 0 ohne Rang, sonst 1 (Bronze) bis 9 (Infinity). */
export const rankIndex = (level: number) => MASTERY_TIERS.filter((t) => level >= t.level).length

export const canPrestige = (m: Pick<Mastery, 'level' | 'stars'>) =>
  m.stars < CARD_PRESTIGE.maxStars && masteryTier(m.level) !== '' &&
  rankIndex(m.level) > MASTERY_TIERS.findIndex((t) => t.name === CARD_PRESTIGE.fromTier)

/** Der beste Arbeitssatz: die weiteste Strecke, sonst das schwerste Gewicht, sonst die meisten Wiederholungen oder die längste Zeit. */
export function bestSet(sets: readonly SetRecord[]): SetRecord | null {
  const score = (s: SetRecord) => [s.distanceKm ?? 0, s.weightKg, s.reps, s.durationSec ?? 0]
  let best: SetRecord | null = null
  for (const s of sets) {
    if (s.warmup) continue
    if (!best) { best = s; continue }
    const a = score(s), b = score(best), i = a.findIndex((v, k) => v !== b[k])
    if (i >= 0 && a[i] > b[i]) best = s
  }
  return best
}

/**
 * Karten, deren Rang seit dem letzten Ansehen gestiegen ist (Übung → bisheriger Rang).
 * Beim allerersten Besuch (`seen` = null) wird nichts gefeiert.
 */
export function rankUps(seen: Readonly<Record<string, number>> | null, cards: readonly Pick<Mastery, 'exerciseId' | 'level'>[]): Record<string, number> {
  const out: Record<string, number> = {}
  if (!seen) return out
  for (const c of cards) {
    const old = seen[c.exerciseId] ?? 0
    if (rankIndex(c.level) > old) out[c.exerciseId] = old
  }
  return out
}
