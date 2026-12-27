import { cardioCredit, cardioMinutes, machineKm } from './strength'
import { BASE_DAYS_PER_WEEK, CARDIO } from '../config/balance'
import {
  BLOCK, MATERIALS, MINE, ORES, SMELT, STARS, TREASURES, TREASURE_BY_ID, TREASURE_ODDS, TREASURE_RARITY, UPGRADE, UPGRADES, UPGRADE_BY_ID,
  type Ore, type TreasureRarity, type UpgradeKind, MINE_ZONES, ORES_PER_ZONE } from '../config/mine'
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

/** Cardio bringt auch über dem Wochenplan noch etwas. */
export function cardioFactor(w: Pick<WorkoutRecord, 'share' | 'xpFactor'>): number {
  return mineFactor(w) || (w.share ?? 0) * BASE_DAYS_PER_WEEK * CARDIO.overPlan
}

/* ---------- Ausbauten ---------- */

/** Stufe je Ausbau-ID */
export type Levels = Record<string, number>

/** Jeder startet mit einer Spitzhacke und einer Lore. */
export const START_LEVELS: Levels = { pick: 1, cart: 1 }

/** Zusatzfaktor aus allen erreichten Sprüngen */
export function jumpMult(level: number): number {
  const m = UPGRADE.jumps.reduce((a, [at, x]) => (level >= at ? a * x : a), 1)
  const last = UPGRADE.jumps[UPGRADE.jumps.length - 1][0]
  return m * UPGRADE.everyMult ** Math.max(0, Math.floor((level - last) / UPGRADE.every))
}
/** Wirkung eines Ausbaus auf dieser Stufe (1 = keine) */
export const upgradeMult = (level: number) => (1 + UPGRADE.step * level) * jumpMult(level)

/** Der letzte und der nächste Sprung, für den Fortschrittsbalken */
export function nextJump(level: number): { from: number; at: number; mult: number } {
  let from = 0
  for (const [at, mult] of UPGRADE.jumps) {
    if (level < at) return { from, at, mult }
    from = at
  }
  from += Math.floor((level - from) / UPGRADE.every) * UPGRADE.every
  return { from, at: from + UPGRADE.every, mult: UPGRADE.everyMult }
}

export const materialIndex = (level: number) => MATERIALS.reduce((a, m, i) => (level >= m.from ? i : a), 0)

const oneCost = (id: string, level: number) => Math.round(UPGRADE_BY_ID[id].cost * UPGRADE.growth ** level)
/** Kosten für n Stufen auf einmal: genau so viel wie n einzelne Käufe. */
export function upgradeCost(id: string, level: number, n = 1): number {
  let sum = 0
  for (let i = 0; i < n; i++) sum += oneCost(id, level + i)
  return sum
}
/** So viele Stufen sind mit diesem Geld drin */
export function maxLevels(id: string, level: number, money: number): number {
  let n = 0, sum = 0
  while (n < 1000 && (sum += oneCost(id, level + n)) <= money) n++
  return n
}

/** Anzahl der sichtbaren Ausbauten. Was man besitzt, bleibt immer offen. */
export function unlockedCount(levels: Levels): number {
  let n = 2
  while (n < UPGRADES.length && ((levels[UPGRADES[n - 1].id] ?? 0) >= UPGRADE.unlockAt || (levels[UPGRADES[n].id] ?? 0) > 0)) n++
  return n
}

export const kindMult = (kind: UpgradeKind, levels: Levels) =>
  UPGRADES.reduce((a, u) => (u.kind === kind ? a * upgradeMult(levels[u.id] ?? 0) : a), 1)

/** Alte Ausbauten (nur Spitzhacke und Lore): die neue Stufe wirkt mindestens so stark wie die alte. */
export function convertLevels(pick: number, cart: number): Levels {
  const atLeast = (want: number) => {
    let l = 1
    while (upgradeMult(l) < want) l++
    return l
  }
  return { pick: atLeast(1.2 ** pick), cart: atLeast(1.15 ** cart) }
}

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

type HaulSet = Pick<SetRecord, 'id' | 'loggedAt' | 'exerciseId' | 'warmup' | 'distanceKm' | 'durationSec' | 'prs' | 'goal'>

/**
 * Ausbeute eines Workouts, Satz für Satz. `sets` in der Reihenfolge des Trainings.
 * Läufe zählen je Kilometer. Kraft bringt über MINE.maxSets hinaus nichts mehr, Cardio hat keine Grenze,
 * zählt aber nach CARDIO immer flacher.
 * `furnace` = Schmelzofen vorhanden: unterhalb der Kohleschicht kommt dann Brennstoff als Beifund dazu.
 */
export function haulOf(
  w: Pick<WorkoutRecord, 'share' | 'xpFactor'>, sets: readonly HaulSet[], oreMult: number, depth: number, furnace = false,
): { ores: OreBag; bySet: Map<number, SetHaul>; hits: number } {
  const planned = mineFactor(w)
  const endurance = cardioFactor(w)
  const bySet = new Map<number, SetHaul>()
  const veins = new Set<string>()
  const goals = new Set<string>()
  let used = 0, lifted = 0, minutes = 0
  for (const s of [...sets].sort((a, b) => a.loggedAt - b.loggedAt)) {
    if (s.warmup) continue
    const km = (s.distanceKm ?? 0) + machineKm(s)
    const factor = km ? endurance : planned
    if (factor === 0) continue
    let eq: number
    if (km) {
      const min = cardioMinutes(s)
      const share = min > 0 ? (cardioCredit(minutes + min) - cardioCredit(minutes)) / min : 1
      minutes += min
      eq = km * MINE.setsPerKm * share
    } else {
      eq = Math.min(1, MINE.maxSets - lifted)
      lifted += eq
    }
    if (eq <= 0) continue
    used += eq
    const vein = !!s.prs?.length && !veins.has(s.exerciseId) && veins.size < MINE.maxVeins
    if (vein) veins.add(s.exerciseId)
    const goal = !km && !!s.goal && !goals.has(s.exerciseId)
    if (goal) goals.add(s.exerciseId)
    const rnd = seeded(Math.imul((s.id ?? 0) + 1, 2654435761) ^ (s.loggedAt % 4294967296))
    const ores: OreBag = {}
    const parts = km ? Math.max(1, Math.round(eq / MINE.setsPerKm)) : 1
    // Eine Goldader wirkt bei Läufen nur auf einen Kilometer, sonst wäre ein Lauf zehnmal so viel wert wie Kraft
    for (let p = 0; p < parts; p++) {
      const jitter = 1 + (rnd() * 2 - 1) * MINE.jitter
      const n = Math.max(1, Math.round((MINE.orePerSet * eq * factor * oreMult * jitter * ((vein && p === 0 ? MINE.veinMult : 1) + (goal ? MINE.goalBonus : 0))) / parts))
      const ore = pickLayer(depth, rnd)
      ores[ore.id] = (ores[ore.id] ?? 0) + n
      if (furnace && depth >= MINE.layerWeights.length && rnd() < SMELT.coalChance) ores.kohle = (ores.kohle ?? 0) + Math.ceil(n * SMELT.coalShare)
    }
    bySet.set(s.id ?? 0, { ores, vein })
  }
  return { ores: addBags(...[...bySet.values()].map((x) => x.ores)), bySet, hits: Math.round(used) }
}

/** Neue Schläge auf den Riesenblock: wie oft er bricht und wie viele Schläge danach im nächsten stecken. */
export function hitBlock(before: number, add: number): { broken: number; hits: number } {
  const all = before + Math.max(0, add)
  return { broken: Math.floor(all / BLOCK.hits), hits: all % BLOCK.hits }
}

/** Nach so vielen zerbrochenen Blöcken: ist der nächste ein Wächterblock? */
export const isWarden = (broken: number) => (broken + 1) % BLOCK.wardenEvery === 0

/** Ist unter den `add` nächsten zerbrochenen Blöcken ein Wächter? */
export const wardenFalls = (broken: number, add: number) => Math.floor((broken + add) / BLOCK.wardenEvery) > Math.floor(broken / BLOCK.wardenEvery)

/** Zugabe für zerbrochene Blöcke: Erz der tiefsten offenen Schicht */
export function blockReward(broken: number, factor: number, oreMult: number, depth: number): OreBag {
  if (broken <= 0 || factor <= 0) return {}
  return { [ORES[depth].id]: Math.max(1, Math.round(MINE.orePerSet * BLOCK.hits * BLOCK.share * factor * oreMult * broken)) }
}

/** Zustand des Bildes: 0 heil, 3 kurz vor dem Bruch */
export const blockStage = (hits: number) => Math.min(3, Math.floor((hits / BLOCK.hits) * 4))

/** Erz ohne die Block-Zugabe */
export const withoutBlock = (ores: OreBag, block: OreBag | undefined): OreBag =>
  block ? Object.fromEntries(Object.entries(ores).map(([k, v]) => [k, v - (block[k] ?? 0)]).filter(([, v]) => (v as number) > 0)) : ores

/** Preis-Faktor beim Verkauf: Ausbauten, erfüllte Planwochen und behaltene Schätze. */
export const priceMult = (upgrades: number, weeks: number, treasureBonus: number) =>
  upgrades * (1 + weeks * MINE.weekBonus) * (1 + treasureBonus)

/** Sterne bei so vielen behaltenen Stücken: das erste hat keinen, jedes weitere bringt einen */
export const starsOf = (copies: number) => Math.max(0, Math.min(STARS.max, copies - 1))
/** Bonus des n-ten Stücks desselben Schatzes. Über dem letzten Stern bleibt er gleich hoch. */
export const copyBonus = (id: string, n: number) => TREASURE_RARITY[TREASURE_BY_ID[id].rarity].bonus * (1 + STARS.step * starsOf(n))

/** Wirkung aller behaltenen Schätze zusammen (0,12 = 12 % mehr). Große Funde wirken immer voll, kleine zählen zusammen. */
export function treasureBonus(items: readonly string[]): number {
  let sum = 0
  let mult = 1
  const copies = new Map<string, number>()
  for (const id of items) {
    const t = TREASURE_BY_ID[id]
    if (!t) continue
    const n = (copies.get(id) ?? 0) + 1
    copies.set(id, n)
    if (TREASURE_RARITY[t.rarity].full) mult *= 1 + copyBonus(id, n)
    else sum += copyBonus(id, n)
  }
  return (1 + sum) * mult - 1
}

export interface SaleLine {
  ore: Ore
  /** Menge im Lager */
  count: number
  value: number
  /** Wird im Ofen zu ore.product */
  smelted: boolean
  /** Davon mit Kohle beheizt (mit Aufpreis) */
  heated: number
  /** Nur bei Kohle: so viel davon verheizt der Ofen */
  burnt: number
}

/** Verkaufszeilen, billigstes Erz zuerst (das Beste kommt zum Schluss). */
export function saleLines(bag: OreBag, mult: number, furnace = false): SaleLine[] {
  const coal = bag.kohle ?? 0
  // Die Kohle geht zuerst an das wertvollste Erz
  let heat = furnace ? coal * SMELT.oresPerCoal : 0
  let used = 0
  const lines: SaleLine[] = []
  for (const ore of [...ORES].reverse()) {
    const count = bag[ore.id] ?? 0
    if (count <= 0) continue
    const smelted = furnace && !!ore.product
    const heated = smelted ? Math.min(count, heat) : 0
    heat -= heated
    used += heated
    const burnt = ore.product ? 0 : Math.min(count, Math.ceil(used / SMELT.oresPerCoal))
    lines.push({ ore, count, smelted, heated, burnt, value: Math.round((count - burnt + heated * SMELT.bonus) * ore.price * mult) })
  }
  return lines.reverse()
}

/** Anteil der geschmolzenen Ware, für den die Kohle reicht. null = es gibt nichts zu schmelzen. */
export function heatShare(lines: readonly SaleLine[]): number | null {
  const all = lines.reduce((a, l) => a + (l.smelted ? l.count : 0), 0)
  return all > 0 ? lines.reduce((a, l) => a + l.heated, 0) / all : null
}

export const bagValue = (bag: OreBag, mult: number, furnace = false) => saleLines(bag, mult, furnace).reduce((a, l) => a + l.value, 0)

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

/** Chance auf genau diesen Schatz in dieser Kiste */
export const treasureChance = (tier: keyof typeof TREASURE_ODDS, id: string): number => {
  const rarity = TREASURE_BY_ID[id].rarity
  return TREASURE_ODDS[tier][rarity] / TREASURES.filter((t) => t.rarity === rarity).length
}

/** Verkaufswert eines Schatzes, gemessen am Wert deiner letzten Ausbeute */
export const treasureValue = (rarity: TreasureRarity, haulValue: number) => Math.max(100, Math.round(haulValue * TREASURE_RARITY[rarity].hauls))

/**
 * Heutiger Verkaufswert: wächst mit der Mine, nie unter dem Wert beim Fund.
 * Der eigene Bonus zählt nicht mit, sonst brächte "behalten und sofort verkaufen" mehr als verkaufen.
 */
export function treasureWorth(t: { item: string; value: number; state: string }, haulValue: number, kept: readonly string[]): number {
  const def = TREASURE_BY_ID[t.item]
  if (!def) return t.value
  const i = t.state === 'kept' ? kept.indexOf(t.item) : -1
  const own = i < 0 ? 1 : (1 + treasureBonus(kept.filter((_, k) => k !== i))) / (1 + treasureBonus(kept))
  return Math.max(t.value, treasureValue(def.rarity, haulValue * own))
}

/** In welcher Tiefe (0 = Stollen) die Schicht liegt */
export const zoneOf = (depth: number) => Math.max(0, Math.min(MINE_ZONES.length - 1, Math.floor(depth / ORES_PER_ZONE)))
