import { DROPS } from '../config/balance'
import { DROP_POOL } from './rewards'

export interface DropInput {
  /** Anteil an der Planwoche, den dieses Workout ausmacht. 0 = über dem Plan, keine Chance. */
  share: number
  /** Planwochen seit dem letzten Fund, inklusive dieses Workouts */
  weeksSinceLast: number
  /** Schon gefundene Stücke */
  owned: ReadonlySet<string>
  hadDrop: boolean
  freezes: number
  rnd: () => number
  /** Talent Sammler: Faktor auf die Fundchance (Standard 1) */
  chanceMult?: number
  /** Talent Vorratskammer: Höchstzahl Freezes */
  maxStock?: number
}

/** Wählt ein Stück aus. Keine Dopplungen. null = Topf leer und Freeze-Vorrat voll. */
export function pickDrop(owned: ReadonlySet<string>, freezes: number, rnd: () => number, maxStock: number = DROPS.maxFreezeStock): string | null {
  const pool = DROP_POOL.filter((x) => !owned.has(x))
  const freezeOk = freezes < maxStock
  if (freezeOk && (pool.length === 0 || rnd() < DROPS.freezeShare)) return 'freeze'
  return pool.length ? pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))] : null
}

/** Gibt es nach diesem Workout einen Fund? Mit Garantie, damit niemand leer ausgeht. */
export function rollDrop(i: DropInput): string | null {
  if (i.share <= 0) return null
  const limit = i.hadDrop ? DROPS.guaranteedWeeks : DROPS.firstWithinWeeks
  const sure = i.weeksSinceLast >= limit - 1e-9
  if (!sure && i.rnd() >= DROPS.perWeek * i.share * (i.chanceMult ?? 1)) return null
  return pickDrop(i.owned, i.freezes, i.rnd, i.maxStock)
}
