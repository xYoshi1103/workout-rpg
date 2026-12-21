import { RANKS } from '../config/balance'
import { ACHIEVEMENTS, type Rarity } from '../config/achievements'
import { FREEZE_REWARDS, THEMES, TITLE_MIN_RARITY, type ThemeDef, type Unlock } from '../config/rewards'
import { rankForLevel } from './level'

const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary']

export interface RewardState {
  /** Index des aktuellen Rangs */
  rank: number
  achievements: ReadonlySet<string>
}

export function isUnlocked(u: Unlock, s: RewardState): boolean {
  if (!u) return true
  return 'rank' in u ? s.rank >= u.rank : s.achievements.has(u.achievement)
}

export const rewardState = (level: number, achievements: ReadonlySet<string>): RewardState => ({
  rank: rankForLevel(level).index,
  achievements,
})

/** Beschreibung der Bedingung, z. B. "Rang Stahlkrieger" oder "Geheim". */
export function unlockText(t: { unlock: Unlock; secret?: boolean }): string {
  if (t.secret) return 'Geheim: entdecke, wie man es freischaltet'
  const u = t.unlock
  if (!u) return 'Von Anfang an'
  if ('rank' in u) return `Ab Rang ${RANKS[u.rank]?.title ?? u.rank}`
  return `Abzeichen ${ACHIEVEMENTS.find((a) => a.id === u.achievement)?.name ?? u.achievement}`
}

/** Das Thema, das wirklich gilt: Auswahl, falls freigeschaltet, sonst Standard. */
export function activeTheme(themeId: string | undefined, s: RewardState): ThemeDef {
  const t = THEMES.find((x) => x.id === themeId)
  return t && isUnlocked(t.unlock, s) ? t : THEMES[0]
}

export interface TitleOption {
  id: string
  label: string
  from: string
}

/** Alle wählbaren Titel (freigeschaltet). */
export function availableTitles(s: RewardState): TitleOption[] {
  const ranks = RANKS.filter((_, i) => i <= s.rank).map((r, i) => ({ id: `rank:${i}`, label: r.title, from: 'Rang' }))
  const min = RARITY_ORDER.indexOf(TITLE_MIN_RARITY)
  const ach = ACHIEVEMENTS.filter((a) => s.achievements.has(a.id) && RARITY_ORDER.indexOf(a.rarity) >= min).map((a) => ({
    id: `ach:${a.id}`, label: a.name, from: 'Abzeichen',
  }))
  return [...ranks, ...ach]
}

/** Gewählter Titel, sonst der Rangtitel. */
export function currentTitle(titleId: string | undefined, level: number, s: RewardState): string {
  return availableTitles(s).find((t) => t.id === titleId)?.label ?? rankForLevel(level).title
}

/** Zusätzliche Freeze-Plätze durch Ränge. */
export const bonusFreezes = (rank: number): number => FREEZE_REWARDS.filter((f) => rank >= f.rank).length
