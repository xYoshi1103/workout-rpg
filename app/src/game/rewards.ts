import { RANKS } from '../config/balance'
import { ACHIEVEMENTS, type Rarity } from '../config/achievements'
import {
  EFFECTS, EMBLEMS, EXTRA_TITLES, FEATURE_UNLOCKS, GEAR, FREEZE_REWARDS, THEMES, TITLE_MIN_RARITY,
  type FeatureId, type ThemeDef, type Unlock,
} from '../config/rewards'
import { SEASONS } from '../config/seasons'
import { rankForLevel } from './level'

const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary']

export interface RewardState {
  /** Höchster je erreichter Rang (nach einem Prestige bleiben alle Rang-Belohnungen offen) */
  rank: number
  prestige: number
  achievements: ReadonlySet<string>
  /** Sammelstücke, z. B. 'theme:frost' */
  items: ReadonlySet<string>
}

const NONE: ReadonlySet<string> = new Set()

/** Rang, der für Belohnungen zählt. Prestige nimmt nie etwas weg. */
export const rewardRank = (level: number, prestige = 0) => (prestige > 0 ? RANKS.length - 1 : rankForLevel(level).index)

export const rewardState = (
  level: number, achievements: ReadonlySet<string>, items: ReadonlySet<string> = NONE, prestige = 0,
): RewardState => ({ rank: rewardRank(level, prestige), prestige, achievements, items })

export function isUnlocked(u: Unlock, s: RewardState): boolean {
  if (!u) return true
  if ('rank' in u) return s.rank >= u.rank
  if ('prestige' in u) return s.prestige >= u.prestige
  if ('item' in u) return s.items.has(u.item)
  return s.achievements.has(u.achievement)
}

/** Beschreibung der Bedingung, z. B. "Ab Rang Stahlkrieger". */
export function unlockText(t: { unlock: Unlock; secret?: boolean }): string {
  if (t.secret) return 'Geheim: entdecke, wie man es freischaltet'
  const u = t.unlock
  if (!u) return 'Von Anfang an'
  if ('rank' in u) return `Ab Rang ${RANKS[u.rank]?.title ?? u.rank}`
  if ('prestige' in u) return `Prestige ${u.prestige}`
  if ('item' in u) return u.from === 'Fund' ? 'Seltener Fund' : u.from
  return `Abzeichen ${ACHIEVEMENTS.find((a) => a.id === u.achievement)?.name ?? u.achievement}`
}

/** Die Auswahl, falls sie freigeschaltet ist, sonst der erste (Standard-)Eintrag. */
function pick<T extends { id: string; unlock: Unlock }>(list: readonly T[], id: string | undefined, s: RewardState): T {
  const t = list.find((x) => x.id === id)
  return t && isUnlocked(t.unlock, s) ? t : list[0]
}
export const activeTheme = (id: string | undefined, s: RewardState): ThemeDef => pick(THEMES, id, s)
export const activeEmblem = (id: string | undefined, s: RewardState) => pick(EMBLEMS, id, s)
export const activeEffect = (id: string | undefined, s: RewardState) => pick(EFFECTS, id, s)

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
  const extra = EXTRA_TITLES.filter((t) => isUnlocked(t.unlock, s)).map((t) => ({ id: `title:${t.id}`, label: t.name, from: unlockText(t) }))
  return [...ranks, ...ach, ...extra]
}

/** Gewählter Titel, sonst der Rangtitel. */
export function currentTitle(titleId: string | undefined, level: number, s: RewardState): string {
  return availableTitles(s).find((t) => t.id === titleId)?.label ?? rankForLevel(level).title
}

/** Zusätzliche Freeze-Plätze durch Ränge. */
export const bonusFreezes = (rank: number): number => FREEZE_REWARDS.filter((f) => rank >= f.rank).length

export const featureLevel = (id: FeatureId): number => FEATURE_UNLOCKS.find((f) => f.id === id)!.level

export const featureOpen = (id: FeatureId, level: number, prestige = 0) => prestige > 0 || level >= featureLevel(id)

/** Was genau dieser Rang freischaltet, für die Rangaufstiegs-Feier. */
export function rankRewards(rank: number): string[] {
  const at = (u: Unlock) => !!u && 'rank' in u && u.rank === rank
  return [
    ...THEMES.filter((t) => at(t.unlock)).map((t) => `Farbthema ${t.name}`),
    ...EMBLEMS.filter((t) => at(t.unlock)).map((t) => `Emblem ${t.name}`),
    ...EFFECTS.filter((t) => at(t.unlock)).map((t) => `Konfetti ${t.name}`),
    ...FREEZE_REWARDS.filter((f) => f.rank === rank).map(() => '+1 Freeze-Platz'),
  ]
}

/* ---------- Sammelstücke ---------- */

const KINDS = [
  { key: 'theme', label: 'Farbthema', list: THEMES },
  { key: 'title', label: 'Titel', list: EXTRA_TITLES },
  { key: 'emblem', label: 'Emblem', list: EMBLEMS },
  { key: 'effect', label: 'Konfetti', list: EFFECTS },
  { key: 'gear', label: 'Ausrüstung', list: GEAR },
] as const

/** Alles, was als Überraschungs-Fund auftauchen kann. */
export const DROP_POOL: string[] = KINDS.flatMap((k) =>
  k.list.flatMap((x) => (x.unlock && 'item' in x.unlock && x.unlock.from === 'Fund' ? [x.unlock.item] : [])),
)

/** Anzeigename eines Sammelstücks. */
export function describeItem(item: string): { kind: string; name: string } {
  if (item === 'freeze') return { kind: 'Fängt eine verpasste Einheit ab', name: 'Gratis-Freeze' }
  if (item.startsWith('badge:')) {
    return { kind: 'Saison-Abzeichen', name: SEASONS[Number(item.slice(6)) % SEASONS.length].name }
  }
  for (const k of KINDS) {
    const x = k.list.find((d) => d.unlock && 'item' in d.unlock && d.unlock.item === item)
    if (x) return { kind: k.label, name: x.name }
  }
  return { kind: 'Sammelstück', name: item }
}
