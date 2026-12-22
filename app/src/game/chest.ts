import { DROPS } from '../config/balance'
import { CHEST_ORDER, CHESTS, type ChestTier } from '../config/engagement'
import type { SetRecord } from '../db/types'
import { DROP_POOL } from './rewards'
import { epley1RM } from './strength'

/** Wert einer Leistung für den Vergleich: geschätztes Maximum, bei Körpergewicht die Wiederholungen. */
export const strengthOf = (s: Pick<SetRecord, 'weightKg' | 'reps'>): number =>
  s.weightKg > 0 ? epley1RM(s.weightKg, s.reps) : s.reps

export const chestTierFor = (improvement: number): ChestTier =>
  [...CHEST_ORDER].reverse().find((t) => improvement >= CHESTS.tiers[t].from) ?? 'wood'

export interface ChestEarned {
  tier: ChestTier
  exerciseId: string
  /** Anteil, um den die Bestleistung stieg (0,04 = 4 %) */
  improvement: number
}

/**
 * Prüft ein Workout auf echte Rekorde. `before` = alle früheren Sätze (ohne dieses Workout).
 * Liefert die größte Steigerung. Erste Sätze einer Übung zählen nicht, Läufe auch nicht.
 */
export function chestForWorkout(
  mine: readonly SetRecord[], before: readonly SetRecord[], isRun: (exerciseId: string) => boolean,
): ChestEarned | null {
  let best: ChestEarned | null = null
  for (const s of mine) {
    if (s.warmup || !s.prs?.length || isRun(s.exerciseId)) continue
    const prev = Math.max(0, ...before.filter((x) => x.exerciseId === s.exerciseId && !x.warmup).map(strengthOf))
    const now = strengthOf(s)
    if (prev <= 0 || now <= prev) continue
    const improvement = now / prev - 1
    if (!best || improvement > best.improvement) best = { tier: chestTierFor(improvement), exerciseId: s.exerciseId, improvement }
  }
  return best
}

/** Ein Fund aus der Truhe: 'shine:<Übung>', ein Sammelstück oder 'freeze'. */
export type Loot = string

export interface OpenInput {
  tier: ChestTier
  owned: ReadonlySet<string>
  freezes: number
  maxFreezes?: number
  /** Übungen, deren Karte noch keinen Glanz hat (nur trainierte) */
  shinable: readonly string[]
  rnd: () => number
}

const pickOf = <T,>(list: readonly T[], rnd: () => number) => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))]

/** Würfelt den Inhalt. Keine Dopplungen innerhalb einer Truhe. Ist alles gesammelt, bleibt sie leer. */
export function openChest(i: OpenInput): Loot[] {
  const def = CHESTS.tiers[i.tier]
  const owned = new Set(i.owned)
  const shinable = [...i.shinable]
  let freezes = i.freezes
  const max = i.maxFreezes ?? DROPS.maxFreezeStock
  const loot: Loot[] = []

  for (let n = 0; n < def.pulls; n++) {
    const pool = DROP_POOL.filter((x) => !owned.has(x))
    const options = {
      shine: shinable.length > 0,
      cosmetic: pool.length > 0,
      freeze: freezes < max,
    }
    let kind: 'shine' | 'cosmetic' | 'freeze' | null = null
    if (n === 0 && i.tier === 'gold' && CHESTS.goldFirstCosmetic && options.cosmetic) kind = 'cosmetic'
    else {
      const w = (['shine', 'cosmetic', 'freeze'] as const).filter((k) => options[k])
      const total = w.reduce((a, k) => a + def.weights[k], 0)
      if (total > 0) {
        let r = i.rnd() * total
        kind = w.find((k) => (r -= def.weights[k]) < 0) ?? w[w.length - 1]
      }
    }
    if (kind === null) break
    if (kind === 'shine') {
      const id = pickOf(shinable, i.rnd)
      shinable.splice(shinable.indexOf(id), 1)
      loot.push(`shine:${id}`)
    } else if (kind === 'cosmetic') {
      const id = pickOf(pool, i.rnd)
      owned.add(id)
      loot.push(id)
    } else {
      freezes++
      loot.push('freeze')
    }
  }
  return loot
}
