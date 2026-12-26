import { BASE_DAYS_PER_WEEK } from '../config/balance'
import {
  MINE, ORES, STEPS_PER_MATERIAL, TREASURES, TREASURE_ODDS, TREASURE_RARITY, UPGRADES,
  type Ore, type Track, type TreasureRarity,
} from '../config/mine'
import type { SetRecord, WorkoutRecord } from '../db/types'

/** Menge je Erz-ID */
export type OreBag = Record<string, number>

/** Fester Zufall aus einer Zahl: Vorschau im Workout und Abrechnung ergeben dasselbe. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const addBags = (...bags: readonly OreBag[]): OreBag => {
  const out: OreBag = {}
  for (const b of bags) for (const [k, v] of Object.entries(b)) out[k] = (out[k] ?? 0) + v
  return out
}
export const bagCount = (b: OreBag) => Object.values(b).reduce((a, v) => a + v, 0)

/** Anteil am Plan: Mehrtraining (nicht voll im Wochenplan) bringt kein Erz. */
export function mineFactor(w: Pick<WorkoutRecord, 'share' | 'xpFactor'>): number {
  const full = (w.share ?? 0) * BASE_DAYS_PER_WEEK
  return full > 0 && (w.xpFactor ?? 0) >= full * 0.99 ? full : 0
}

/** Ausbau-Wirkung */
export const trackMult = (t: Track, level: number) => UPGRADES[t].mult ** level
export const trackCost = (t: Track, level: number) => Math.round(UPGRADES[t].baseCost * UPGRADES[t].growth ** level)

/** Name einer Stufe, z. B. "Eisen II". Nach dem letzten Material zählt es endlos weiter. */
export function trackName(t: Track, level: number): string {
  const { names } = UPGRADES[t]
  const m = Math.min(names.length - 1, Math.floor(level / STEPS_PER_MATERIAL))
  return `${names[m]} ${level - m * STEPS_PER_MATERIAL + 1}`
}
export const trackMaterial = (t: Track, level: number) => Math.min(UPGRADES[t].names.length - 1, Math.floor(level / STEPS_PER_MATERIAL))

function pickLayer(depth: number, rnd: () => number): Ore {
  let r = rnd()
  for (const [k, w] of MINE.layerWeights.entries()) if ((r -= w) < 0) return ORES[Math.max(0, depth - k)]
  return ORES[depth]
}

export interface SetHaul {
  ores: OreBag
  /** Goldader durch einen Rekord */
  vein: boolean
}

type HaulSet = Pick<SetRecord, 'id' | 'loggedAt' | 'exerciseId' | 'warmup' | 'distanceKm' | 'prs'>

/**
 * Ausbeute eines Workouts, Satz für Satz. `sets` in der Reihenfolge des Trainings.
 * Läufe zählen je Kilometer. Über MINE.maxSets hinaus kommt nichts mehr dazu.
 */
export function haulOf(
  w: Pick<WorkoutRecord, 'share' | 'xpFactor'>, sets: readonly HaulSet[], pick: number, depth: number,
): { ores: OreBag; bySet: Map<number, SetHaul> } {
  const factor = mineFactor(w)
  const bySet = new Map<number, SetHaul>()
  const veins = new Set<string>()
  let used = 0
  for (const s of [...sets].sort((a, b) => a.loggedAt - b.loggedAt)) {
    if (s.warmup || factor === 0) continue
    const want = s.distanceKm ? s.distanceKm * MINE.setsPerKm : 1
    const eq = Math.min(want, MINE.maxSets - used)
    if (eq <= 0) continue
    used += eq
    const vein = !!s.prs?.length && !veins.has(s.exerciseId) && veins.size < MINE.maxVeins
    if (vein) veins.add(s.exerciseId)
    const rnd = seeded(Math.imul((s.id ?? 0) + 1, 2654435761) ^ (s.loggedAt % 4294967296))
    const ores: OreBag = {}
    const parts = s.distanceKm ? Math.max(1, Math.round(eq / MINE.setsPerKm)) : 1
    // Eine Goldader wirkt bei Läufen nur auf einen Kilometer, sonst wäre ein Lauf zehnmal so viel wert wie Kraft
    for (let p = 0; p < parts; p++) {
      const jitter = 1 + (rnd() * 2 - 1) * MINE.jitter
      const n = Math.max(1, Math.round((MINE.orePerSet * eq * factor * trackMult('pick', pick) * jitter * (vein && p === 0 ? MINE.veinMult : 1)) / parts))
      const ore = pickLayer(depth, rnd)
      ores[ore.id] = (ores[ore.id] ?? 0) + n
    }
    bySet.set(s.id ?? 0, { ores, vein })
  }
  return { ores: addBags(...[...bySet.values()].map((x) => x.ores)), bySet }
}

/** Preis-Faktor beim Verkauf: Lore, erfüllte Planwochen und behaltene Schätze. */
export const priceMult = (cart: number, weeks: number, treasureBonus: number) =>
  trackMult('cart', cart) * (1 + weeks * MINE.weekBonus) * (1 + treasureBonus)

export interface SaleLine {
  ore: Ore
  count: number
  value: number
}

/** Verkaufszeilen, billigstes Erz zuerst (das Beste kommt zum Schluss). */
export const saleLines = (bag: OreBag, mult: number): SaleLine[] =>
  ORES.filter((o) => (bag[o.id] ?? 0) > 0).map((ore) => ({ ore, count: bag[ore.id], value: Math.round(bag[ore.id] * ore.price * mult) }))

export const bagValue = (bag: OreBag, mult: number) => saleLines(bag, mult).reduce((a, l) => a + l.value, 0)

/** Ruhetage-Schicht: abgeschlossene Tage ohne Training seit der letzten Abrechnung. */
export function restDays(paidUntil: number, today: number, trainedDays: ReadonlySet<number>): number {
  let n = 0
  for (let d = today - 1; d > paidUntil && n < MINE.maxRestDays && d > today - 60; d--) if (!trainedDays.has(d)) n++
  return n
}
export const restBag = (last: OreBag | undefined, days: number): OreBag => {
  if (!last || days <= 0) return {}
  return Object.fromEntries(Object.entries(last).map(([k, v]) => [k, Math.ceil(v * MINE.restShare * days)]))
}

export type DepthState = { next: Ore | null; needLevel: number; affordable: boolean; levelOk: boolean }
export function nextDepth(depth: number, money: number, level: number): DepthState {
  const next = ORES[depth + 1] ?? null
  if (!next) return { next: null, needLevel: 0, affordable: false, levelOk: false }
  return { next, needLevel: next.level, affordable: money >= next.cost, levelOk: level >= next.level }
}

export function rollTreasure(tier: 'wood' | 'silver' | 'gold', rnd: () => number) {
  const odds = TREASURE_ODDS[tier]
  const list = (Object.keys(odds) as TreasureRarity[]).filter((k) => odds[k] > 0)
  let r = rnd() * list.reduce((a, k) => a + odds[k], 0)
  const rarity = list.find((k) => (r -= odds[k]) < 0) ?? list[list.length - 1]
  const pool = TREASURES.filter((t) => t.rarity === rarity)
  return pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))]
}

/** Verkaufswert eines Schatzes beim Fund. Er bleibt fest, deshalb lohnt sich die Entscheidung. */
export const treasureValue = (rarity: TreasureRarity, haulValue: number) => Math.max(100, Math.round(haulValue * TREASURE_RARITY[rarity].hauls))
