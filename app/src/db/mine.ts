import { useLiveQuery } from 'dexie-react-hooks'
import { MINE, ORES, TREASURE_BY_ID, TREASURE_RARITY, type Track } from '../config/mine'
import {
  addBags, bagValue, haulOf, nextDepth, priceMult, restBag, restDays, rollTreasure, saleLines, trackCost, treasureValue,
  type OreBag, type SaleLine,
} from '../game/mine'
import { levelFromXp } from '../game/level'
import { dayNumber } from '../lib/date'
import type { AppDB } from './db'
import { db as appDb } from './db'
import type { ChestRecord, HaulRecord, MineRecord, TreasureRecord, WorkoutRecord } from './types'

const EMPTY_MINE: MineRecord = { id: 'main', money: 0, earned: 0, pick: 0, cart: 0, depth: 0, shiftDay: 0 }
const getMine = async (db: AppDB, today: number): Promise<MineRecord> => (await db.mine.get('main')) ?? { ...EMPTY_MINE, shiftDay: today - 1 }

/** Höchstes je erreichtes Level: Prestige verschließt keine Schicht wieder. */
async function bestLevel(db: AppDB): Promise<number> {
  const p = await db.profile.get('main')
  return Math.max(levelFromXp(p?.xp ?? 0).level, p?.maxLevel ?? 0, p?.prestige ? ORES[ORES.length - 1].level : 0)
}

async function bonuses(db: AppDB) {
  const weeks = (await db.questLog.toArray()).filter((q) => q.id.startsWith('weekly-plan:')).length
  const treasures = (await db.treasures.toArray())
    .filter((t) => t.state === 'kept')
    .reduce((a, t) => a + (TREASURE_BY_ID[t.item] ? TREASURE_RARITY[TREASURE_BY_ID[t.item].rarity].bonus : 0), 0)
  return { weeks, treasures }
}

export interface Stock {
  mine: MineRecord
  hauls: HaulRecord[]
  /** Erz aus Workouts, noch nicht verkauft */
  mined: OreBag
  /** Erz aus Ruhetagen */
  rested: OreBag
  restDays: number
  lines: SaleLine[]
  value: number
  mult: number
  weeks: number
  treasureBonus: number
  level: number
  /** Wert der letzten Ausbeute bei heutigen Preisen */
  lastValue: number
}

export async function loadStock(db: AppDB, today: number): Promise<Stock> {
  const mine = await getMine(db, today)
  const hauls = (await db.hauls.toArray()).sort((a, b) => a.at - b.at)
  const { weeks, treasures } = await bonuses(db)
  const mult = priceMult(mine.cart, weeks, treasures)
  const mined = addBags(...hauls.filter((h) => h.soldFor == null).map((h) => h.ores))
  const trained = new Set((await db.workouts.toArray()).filter((w) => w.counted).map((w) => dayNumber(w.startedAt)))
  const last = hauls[hauls.length - 1]
  const days = last ? restDays(Math.max(mine.shiftDay, dayNumber(last.at)), today, trained) : 0
  const rested = restBag(last?.ores, days)
  const lines = saleLines(addBags(mined, rested), mult)
  return {
    mine, hauls, mined, rested, restDays: days, lines, mult, weeks, treasureBonus: treasures,
    value: lines.reduce((a, l) => a + l.value, 0),
    level: await bestLevel(db),
    lastValue: last ? bagValue(last.ores, mult) : 0,
  }
}

/** Nach einem Plan-Workout: Erz einlagern und vielleicht eine Kiste finden. Nur innerhalb einer Transaktion über alle Tabellen. */
export async function settleMine(db: AppDB, w: WorkoutRecord, at: number, rnd: () => number): Promise<void> {
  if (await db.hauls.get(w.id!)) return
  const mine = await getMine(db, dayNumber(at))
  if (!(await db.mine.get('main'))) await db.mine.put(mine)
  const { ores } = haulOf(w, await db.sets.where('workoutId').equals(w.id!).toArray(), mine.pick, mine.depth)
  if (!Object.keys(ores).length) return
  await db.hauls.put({ workoutId: w.id!, at, ores })
  const id = `mine:${w.id}`
  if (rnd() < MINE.chestChance && !(await db.chests.get(id))) {
    await db.chests.add({ id, tier: 'wood', earnedAt: at, workoutId: w.id!, exerciseId: '', improvement: 0, origin: 'mine' })
  }
}

const cap = (x: number) => Math.max(0, Math.min(MINE.maxMoney, x))

export interface Sale {
  lines: SaleLine[]
  total: number
  before: number
  after: number
}

/** Verkauft alles auf einmal. Alles in einer Transaktion: Erz und Geld können nie auseinanderlaufen. */
export async function sellAll(db: AppDB, today: number): Promise<Sale | null> {
  return db.transaction('rw', db.tables, async () => {
    const s = await loadStock(db, today)
    if (s.value <= 0) return null
    for (const h of s.hauls) if (h.soldFor == null) await db.hauls.update(h.workoutId, { soldFor: bagValue(h.ores, s.mult) })
    const after = cap(s.mine.money + s.value)
    await db.mine.put({ ...s.mine, money: after, earned: cap(s.mine.earned + s.value), shiftDay: today - 1 })
    return { lines: s.lines, total: s.value, before: s.mine.money, after }
  })
}

export async function buyUpgrade(db: AppDB, track: Track, today: number): Promise<boolean> {
  return db.transaction('rw', db.mine, async () => {
    const m = await getMine(db, today)
    const cost = trackCost(track, m[track])
    if (m.money < cost) return false
    await db.mine.put({ ...m, money: m.money - cost, [track]: m[track] + 1 })
    return true
  })
}

export async function digDeeper(db: AppDB, today: number): Promise<boolean> {
  return db.transaction('rw', db.mine, db.profile, async () => {
    const m = await getMine(db, today)
    const d = nextDepth(m.depth, m.money, await bestLevel(db))
    if (!d.next || !d.affordable || !d.levelOk) return false
    await db.mine.put({ ...m, money: m.money - d.next.cost, depth: m.depth + 1 })
    return true
  })
}

/* ---------- Schätze ---------- */

/** Der Schatz einer Kiste. Der Verkaufswert steht ab jetzt fest. Nur innerhalb einer Transaktion über alle Tabellen. */
export async function findTreasure(db: AppDB, chest: ChestRecord, rnd: () => number, now: number): Promise<TreasureRecord> {
  const t = rollTreasure(chest.tier, rnd)
  const { lastValue } = await loadStock(db, dayNumber(now))
  const row: TreasureRecord = { id: chest.id, item: t.id, foundAt: now, value: treasureValue(t.rarity, lastValue), state: 'new' }
  await db.treasures.put(row)
  return row
}

export const keepTreasure = (db: AppDB, id: string) =>
  db.transaction('rw', db.treasures, async () => {
    if ((await db.treasures.get(id))?.state === 'new') await db.treasures.update(id, { state: 'kept' })
  })

/** Verkauft einen Schatz, auch einen behaltenen. Gibt den Kontostand davor und danach zurück. */
export async function sellTreasure(db: AppDB, id: string, today: number): Promise<Sale | null> {
  return db.transaction('rw', db.treasures, db.mine, async () => {
    const t = await db.treasures.get(id)
    if (!t || t.state === 'sold') return null
    const m = await getMine(db, today)
    const after = cap(m.money + t.value)
    await db.treasures.update(id, { state: 'sold' })
    await db.mine.put({ ...m, money: after, earned: cap(m.earned + t.value) })
    return { lines: [], total: t.value, before: m.money, after }
  })
}

/** Gelöschtes Workout: unverkauftes Erz verschwindet, für verkauftes geht der Erlös zurück. */
export async function dropHaul(db: AppDB, workoutId: number): Promise<void> {
  const h = await db.hauls.get(workoutId)
  if (!h) return
  await db.hauls.delete(workoutId)
  const m = await db.mine.get('main')
  if (h.soldFor != null && m) await db.mine.put({ ...m, money: cap(m.money - h.soldFor), earned: cap(m.earned - h.soldFor) })
}

/* ---------- Start und Umstieg ---------- */

/**
 * Einmalig: Workouts von vor der Mine bringen ihr Erz nachträglich, damit niemand bei null anfängt.
 * Sicher mehrfach aufrufbar.
 */
export async function openMine(db: AppDB, now = Date.now()): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    if (await db.mine.get('main')) return
    const today = dayNumber(now)
    await db.mine.put({ ...EMPTY_MINE, shiftDay: today - 1 })
    // Die Mine lebt vom Klang: beim ersten Start einmalig an, danach gilt deine Einstellung
    await db.settings.update('main', { sound: true })
    for (const w of await db.workouts.toArray()) {
      if (!w.counted || w.endedAt == null || (await db.hauls.get(w.id!))) continue
      const { ores } = haulOf(w, await db.sets.where('workoutId').equals(w.id!).toArray(), 0, 0)
      if (Object.keys(ores).length) await db.hauls.put({ workoutId: w.id!, at: w.endedAt, ores })
    }
  })
}

/** Die Runs gibt es nicht mehr: ein laufender endet ohne Nachteil, seine noch kommende leichte Woche entfällt. */
export async function retireRuns(db: AppDB, today: number): Promise<void> {
  await db.transaction('rw', db.runs, db.profile, async () => {
    const open = (await db.runs.toArray()).filter((r) => r.endedDay == null)
    if (!open.length) return
    for (const r of open) await db.runs.update(r.id!, { endedDay: today, abandoned: true })
    const p = await db.profile.get('main')
    if (p?.deloads) await db.profile.update('main', { deloads: p.deloads.filter((d) => d.run == null || d.from <= today) })
  })
}

/* ---------- Hooks ---------- */

export function useStock(today: number): Stock | undefined {
  return useLiveQuery(() => loadStock(appDb, today), [today])
}

export function useTreasures(): TreasureRecord[] | undefined {
  return useLiveQuery(async () => (await appDb.treasures.toArray()).sort((a, b) => b.foundAt - a.foundAt), [])
}
