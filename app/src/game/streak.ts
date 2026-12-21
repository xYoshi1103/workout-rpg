import { STREAK } from '../config/balance'
import type { PlanEntry } from '../db/types'
import { weekStart, weekdayOf } from '../lib/date'

export interface StreakInfo {
  /** Länge in Kalendertagen, Ruhetage zählen mit */
  days: number
  best: number
  freezes: number
  /** Verpasste Einheiten dieser Woche, die noch nachgeholt werden können */
  toCatchUp: number
  trainedToday: boolean
}

/** Trainingstage, die an diesem Tag galten. Planänderungen wirken nie rückwirkend. */
export function planOn(plan: readonly PlanEntry[], day: number): number[] {
  let cur = plan[0]?.trainingDays ?? []
  for (const p of plan) if (p.day <= day) cur = p.trainingDays
  return cur
}

/**
 * Regeln:
 * - Ruhetage gehören zum Plan und verlängern die Streak.
 * - Abgerechnet wird pro Woche (Mo-So): Nachgeholte Einheiten zählen voll.
 * - Fehlt am Wochenende noch etwas, springt pro Einheit automatisch ein Freeze ein.
 * - Reichen die Freezes nicht, beginnt die Streak beim nächsten Workout neu.
 * `plan` und `workoutDays` aufsteigend sortiert.
 */
export function computeStreak(
  plan: readonly PlanEntry[],
  workoutDays: readonly number[],
  today: number,
  /** Zusätzliche Freeze-Plätze durch Rang-Belohnungen */
  bonus = 0,
  /** Tage, an denen ein Gratis-Freeze gefunden wurde (zählt über die Höchstzahl hinaus) */
  grants: readonly number[] = [],
): StreakInfo {
  const startFreezes = STREAK.startFreezes + bonus
  const maxFreezes = STREAK.maxFreezes + bonus
  const trained = new Set(workoutDays.filter((d) => d <= today))
  const info: StreakInfo = {
    days: 0,
    best: 0,
    freezes: startFreezes,
    toCatchUp: 0,
    trainedToday: trained.has(today),
  }
  if (trained.size === 0) return info

  let start: number | null = null
  let lastTrained = 0
  let perfect = 0
  const open = [...grants].sort((a, b) => a - b)

  for (let ws = weekStart(Math.min(...trained)); ws <= today; ws += 7) {
    const week = [0, 1, 2, 3, 4, 5, 6].map((i) => ws + i)
    while (open.length && open[0] <= ws + 6) {
      open.shift()
      info.freezes++
    }
    if (start === null) {
      const first = week.find((d) => trained.has(d))
      if (first === undefined) continue
      start = first
    }
    const from = start
    const active = week.filter((d) => d >= from)
    const done = active.filter((d) => trained.has(d))
    if (done.length) lastTrained = done[done.length - 1]
    const isPlanned = (d: number) => planOn(plan, d).includes(weekdayOf(d))

    if (ws + 6 >= today) {
      // Laufende Woche: nur vergangene Tage können offen sein.
      const due = active.filter((d) => d < today && isPlanned(d)).length
      info.toCatchUp = Math.max(0, due - done.length)
      break
    }

    const planned = active.filter(isPlanned).length
    const missed = Math.max(0, planned - done.length)
    if (missed === 0) {
      if (planned > 0 && ++perfect % STREAK.perfectWeeksPerFreeze === 0) {
        if (info.freezes < maxFreezes) info.freezes++
      }
    } else if (missed <= info.freezes) {
      info.freezes -= missed
    } else {
      info.best = Math.max(info.best, lastTrained - start + 1)
      info.freezes = Math.max(info.freezes, startFreezes)
      perfect = 0
      start = null
    }
  }

  if (start !== null) {
    const pendingToday = !info.trainedToday && planOn(plan, today).includes(weekdayOf(today))
    info.days = today - start + (pendingToday ? 0 : 1)
  }
  info.best = Math.max(info.best, info.days)
  return info
}
