import { MAX_LEVEL, RANKS, XP_CURVE } from '../config/balance'

/** XP, die von `level` auf `level + 1` noetig sind. */
export function xpToNext(level: number): number {
  const l = Math.max(1, level)
  const { weeklyXp, startWeeks, earlyGrowth, kneeLevel, lateGrowth } = XP_CURVE
  const weeks = startWeeks + earlyGrowth * Math.min(l, kneeLevel) + lateGrowth * Math.max(0, l - kneeLevel)
  return Math.round((weeks * weeklyXp) / 10) * 10
}

/** Gesamt-XP, die man braucht, um `level` zu erreichen (Level 1 = 0 XP). */
export function totalXpForLevel(level: number): number {
  let sum = 0
  for (let l = 1; l < Math.min(level, MAX_LEVEL); l++) sum += xpToNext(l)
  return sum
}

export interface LevelInfo {
  level: number
  /** XP innerhalb des aktuellen Levels */
  xpInto: number
  /** XP, die dieses Level insgesamt braucht (0 bei Max-Level) */
  xpNeeded: number
  xpRemaining: number
  progress: number
  isMax: boolean
}

export function levelFromXp(totalXp: number): LevelInfo {
  let level = 1
  let rest = Math.max(0, Math.floor(totalXp))
  while (level < MAX_LEVEL && rest >= xpToNext(level)) {
    rest -= xpToNext(level)
    level++
  }
  if (level >= MAX_LEVEL) {
    return { level: MAX_LEVEL, xpInto: rest, xpNeeded: 0, xpRemaining: 0, progress: 1, isMax: true }
  }
  const needed = xpToNext(level)
  return {
    level,
    xpInto: rest,
    xpNeeded: needed,
    xpRemaining: needed - rest,
    progress: rest / needed,
    isMax: false,
  }
}

export function rankIndex(level: number): number {
  let idx = 0
  RANKS.forEach((r, i) => {
    if (level >= r.fromLevel) idx = i
  })
  return idx
}

export const rankForLevel = (level: number) => ({ ...RANKS[rankIndex(level)], index: rankIndex(level) })

export const titleForLevel = (level: number): string => RANKS[rankIndex(level)].title

export function nextRank(level: number): { title: string; atLevel: number } | null {
  const next = RANKS.find((r) => r.fromLevel > level)
  return next ? { title: next.title, atLevel: next.fromLevel } : null
}
