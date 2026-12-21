import { ALMOST_THERE } from '../config/balance'
import { ACHIEVEMENTS, type AchievementDef, type Metric } from '../config/achievements'

export type Metrics = Record<Metric, number>
export const emptyMetrics = (): Metrics => ({
  workouts: 0, sets: 0, volumeKg: 0, km: 0, prs: 0, streakBest: 0, level: 1, quests: 0, bosses: 0, weeks: 0,
  exercises: 0, comebacks: 0, early: 0, night: 0, seasons: 0, finds: 0, prestige: 0,
})

/** Alle Abzeichen, deren Schwelle erreicht ist und die noch nicht freigeschaltet sind. */
export function newlyUnlocked(m: Metrics, unlocked: ReadonlySet<string>): AchievementDef[] {
  return ACHIEVEMENTS.filter((d) => !unlocked.has(d.id) && m[d.metric] >= d.threshold)
}

export interface AchievementProgress {
  def: AchievementDef
  value: number
  share: number
  unlocked: boolean
}

export function achievementProgress(m: Metrics, unlocked: ReadonlySet<string>): AchievementProgress[] {
  return ACHIEVEMENTS.map((def) => ({
    def,
    value: Math.min(m[def.metric], def.threshold),
    share: Math.min(1, m[def.metric] / def.threshold),
    unlocked: unlocked.has(def.id),
  }))
}

/** "Fast geschafft": das nächste offene Abzeichen mit dem höchsten Fortschritt ab ALMOST_THERE. */
export function almostThere(m: Metrics, unlocked: ReadonlySet<string>): AchievementProgress | null {
  const open = achievementProgress(m, unlocked).filter((p) => !p.unlocked && p.share >= ALMOST_THERE && p.share < 1 && !p.def.hidden)
  return open.sort((x, y) => y.share - x.share)[0] ?? null
}
