import { DROPS } from '../config/balance'
import { TALENT_POINTS, WHEEL } from '../config/engagement'
import { GEAR, GEAR_SLOTS, type GearDef, type GearSlot } from '../config/rewards'
import { TALENTS, type TalentDef, type TalentEffects } from '../config/talents'

export const talentById = (id: string): TalentDef | undefined => TALENTS.find((t) => t.id === id)

/** Wirkung der gewählten Talente. Unbekannte Einträge werden ignoriert. */
export function talentEffects(owned: ReadonlySet<string>): TalentEffects {
  return {
    pity: owned.has('luck2') ? WHEEL.pity - 2 : owned.has('luck1') ? WHEEL.pity - 1 : WHEEL.pity,
    dropMult: owned.has('collector2') ? 1.5 : owned.has('collector1') ? 1.25 : 1,
    prSpin: owned.has('double'),
    freezeStock: DROPS.maxFreezeStock + (owned.has('stock') ? 1 : 0),
  }
}

/** Punkte insgesamt: 1 je 5 Level (bleibt nach Prestige erhalten) plus Treffer vom Glücksrad. */
export const talentPointsEarned = (maxLevel: number, wheelHits: number) =>
  Math.floor(maxLevel / TALENT_POINTS.levelsPerPoint) + wheelHits

export const talentPointsSpent = (owned: ReadonlySet<string>) =>
  TALENTS.filter((t) => owned.has(t.id)).reduce((a, t) => a + t.cost, 0)

export type TalentCheck = 'ok' | 'owned' | 'locked' | 'points'

export function canBuyTalent(t: TalentDef, owned: ReadonlySet<string>, pointsLeft: number): TalentCheck {
  if (owned.has(t.id)) return 'owned'
  if (t.requires && !owned.has(t.requires)) return 'locked'
  return pointsLeft >= t.cost ? 'ok' : 'points'
}

/* ---------- Ausrüstung ---------- */

/** Pro Platz: die gewählte Ausrüstung, sonst das beste besessene Stück. */
export function equippedGear(
  items: ReadonlySet<string>, choice: Partial<Record<GearSlot, string>> = {},
): Record<GearSlot, GearDef | null> {
  const out = {} as Record<GearSlot, GearDef | null>
  for (const slot of GEAR_SLOTS) {
    const mine = GEAR.filter((g) => g.slot === slot.id && items.has(`gear:${g.id}`))
    const picked = mine.find((g) => g.id === choice[slot.id])
    out[slot.id] = picked ?? [...mine].sort((a, b) => b.tier - a.tier)[0] ?? null
  }
  return out
}
