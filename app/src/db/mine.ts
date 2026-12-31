import { useLiveQuery } from 'dexie-react-hooks'
import { BASE_DAYS_PER_WEEK } from '../config/balance'
import { CREW_REFUND, MINE, UPGRADES } from '../config/mine'
import {
  START_LEVELS, addBags, bagValue, blockReward, blocksWorth, cardioFactor, hitBlock, mineFactor, withoutBlock, convertLevels, haulOf, kindMult, maxLevels, nextDepth, priceMult, restBag, restDays,
  saleLines, treasureBonus, treasureWorth, unlockedCount, upgradeCost,
  type Levels, type OreBag, type SaleLine,
} from '../game/mine'
import { fullWeeks } from '../game/program'
import { dayNumber } from '../lib/date'
import type { AppDB } from './db'
import { db as appDb } from './db'
import type { HaulRecord, MineRecord, TestSnapshot, TreasureRecord, WorkoutRecord } from './types'

export type Mine = Omit<MineRecord, 'pick' | 'cart'> & { ups: Levels }

const EMPTY_MINE: Mine = { id: 'main', money: 0, earned: 0, ups: START_LEVELS, depth: 0, shiftDay: 0 }
/** Liest die Mine. Ältere Daten (auch aus Sicherungen) werden dabei auf die neuen Ausbauten umgerechnet. */
async function getMine(db: AppDB, today: number): Promise<Mine> {
  const row = await db.mine.get('main')
  if (!row) return { ...EMPTY_MINE, shiftDay: today - 1 }
  const { pick = 0, cart = 0, ups, ...rest } = row
  return { ...rest, ups: ups ?? convertLevels(pick, cart) }
}

/** Dauerhafter Preisbonus: volle Programmwochen, dazu alles, was früher schon verdient war */
async function bonuses(db: AppDB) {
  const early = (await db.questLog.toArray()).filter((q) => q.id.startsWith('weekly-plan:')).length
  const treasures = treasureBonus(keptItems(await db.treasures.toArray()))
  return { weeks: early + fullWeeks(await db.workouts.toArray()), treasures }
}

export interface Stock {
  mine: Mine
  /** Erz-Faktor aller Ausbauten */
  oreMult: number
  /** Schmelzofen vorhanden */
  furnace: boolean
  hauls: HaulRecord[]
  /** Erz aus Workouts, noch nicht verkauft */
  mined: OreBag
  /** Erz aus Ruhetagen */
  rested: OreBag
  restDays: number
  lines: SaleLine[]
  value: number
  /** Übriges Erz der früheren Kumpel und ihr Anteil am Lagerwert */
  crew: OreBag
  crewValue: number
  mult: number
  weeks: number
  treasureBonus: number
  /** Wert der letzten Ausbeute bei heutigen Preisen */
  lastValue: number
}

const hasFurnace = (m: Mine) => (m.ups.ofen ?? 0) > 0

export async function loadStock(db: AppDB, today: number): Promise<Stock> {
  const mine = await getMine(db, today)
  const hauls = (await db.hauls.toArray()).sort((a, b) => a.at - b.at)
  const { weeks, treasures } = await bonuses(db)
  const mult = priceMult(kindMult('preis', mine.ups), weeks, treasures)
  const furnace = hasFurnace(mine)
  const mined = addBags(mine.test?.ores ?? {}, ...hauls.filter((h) => h.soldFor == null).map((h) => h.ores))
  const trained = new Set((await db.workouts.toArray()).filter((w) => w.counted).map((w) => dayNumber(w.startedAt)))
  // Kleine Zusatz-Ausbeuten (Cardio über dem Plan) sind nicht der Maßstab für Ruhetage und Schatzwerte
  const last = [...hauls].reverse().find((h) => !h.extra)
  const days = last ? restDays(Math.max(mine.shiftDay, dayNumber(last.at)), today, trained) : 0
  const rested = restBag(last && withoutBlock(last.ores, last.block), days)
  const own = addBags(mined, rested)
  // Von den Kumpeln zählen nur ganze Stücke
  const crew = Object.fromEntries(Object.entries(mine.crewOres ?? {}).map(([id, n]) => [id, Math.floor(n)]).filter(([, n]) => Number(n) > 0)) as OreBag
  const lines = saleLines(addBags(own, crew), mult, furnace)
  const value = lines.reduce((a, l) => a + l.value, 0)
  return {
    mine, oreMult: kindMult('erz', mine.ups), furnace, hauls, mined, rested, restDays: days, lines, mult, weeks, treasureBonus: treasures,
    value, crew, crewValue: value - bagValue(own, mult, furnace),
    lastValue: last ? bagValue(withoutBlock(last.ores, last.block), mult, furnace) : 0,
  }
}

/** Nach einem Workout: Erz einlagern. Nur innerhalb einer Transaktion über alle Tabellen. */
export async function settleMine(db: AppDB, w: WorkoutRecord, at: number): Promise<void> {
  const extra = mineFactor(w) === 0
  if (await db.hauls.get(w.id!)) return
  const mine = await getMine(db, dayNumber(at))
  if (!(await db.mine.get('main'))) await db.mine.put(mine)
  const oreMult = kindMult('erz', mine.ups)
  const { ores, hits } = haulOf(w, await db.sets.where('workoutId').equals(w.id!).toArray(), oreMult, mine.depth, hasFurnace(mine))
  if (!Object.keys(ores).length) return
  const hit = hitBlock(mine.blockHits ?? 0, hits)
  const block = blockReward(blocksWorth(mine.blocks ?? 0, hit.broken), cardioFactor(w), oreMult, mine.depth)
  await db.mine.update('main', { blockHits: hit.hits, blocks: (mine.blocks ?? 0) + hit.broken })
  await db.hauls.put({ workoutId: w.id!, at, ores: addBags(ores, block), ...(hit.broken > 0 && { block }), ...(extra && { extra }) })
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
    for (const h of s.hauls) if (h.soldFor == null) await db.hauls.update(h.workoutId, { soldFor: bagValue(h.ores, s.mult, s.furnace) })
    const after = cap(s.mine.money + s.value)
    // Angefangene Stücke der Kumpel bleiben liegen
    const crewOres = s.mine.crewOres && Object.fromEntries(Object.entries(s.mine.crewOres).map(([id, n]) => [id, n - (s.crew[id] ?? 0)]))
    const test = s.mine.test && { ...s.mine.test, ores: undefined }
    await db.mine.put({ ...s.mine, ...(test && { test }), money: after, crewOres, earned: cap(s.mine.earned + s.value - s.crewValue), shiftDay: today - 1 })
    return { lines: s.lines, total: s.value, before: s.mine.money, after }
  })
}

/** Kauft n Stufen oder mit 'max' so viele wie möglich. Gibt die alte und neue Stufe zurück. */
export async function buyUpgrade(db: AppDB, id: string, today: number, n: number | 'max' = 1): Promise<{ from: number; to: number; unlocked: boolean } | null> {
  return db.transaction('rw', db.mine, async () => {
    const m = await getMine(db, today)
    const open = unlockedCount(m.ups)
    if (!UPGRADES.slice(0, open).some((u) => u.id === id)) return null
    const from = m.ups[id] ?? 0
    const count = n === 'max' ? maxLevels(id, from, m.money) : n
    const cost = upgradeCost(id, from, count)
    if (count < 1 || m.money < cost) return null
    const ups = { ...m.ups, [id]: from + count }
    await db.mine.put({ ...m, money: m.money - cost, ups })
    return { from, to: from + count, unlocked: unlockedCount(ups) > open }
  })
}

export async function digDeeper(db: AppDB, today: number): Promise<boolean> {
  return db.transaction('rw', db.mine, async () => {
    const m = await getMine(db, today)
    const d = nextDepth(m.depth, m.money)
    if (!d.next || !d.affordable) return false
    await db.mine.put({ ...m, money: m.money - d.next.cost, depth: m.depth + 1 })
    return true
  })
}

/** Früher behaltene Schätze: ihr Preisbonus gilt weiter */
const keptItems = (all: readonly TreasureRecord[]) => all.filter((t) => t.state === 'kept').map((t) => t.item)

/**
 * Einmalig beim Umbau: Kisten, wartende Schätze und Kumpel gibt es nicht mehr. Was noch offen war, wird zu Geld.
 * Mehrfach aufrufbar. Im Testmodus wartet es, bis der echte Stand zurück ist.
 */
export async function retireExtras(db: AppDB, now = Date.now()): Promise<number> {
  return db.transaction('rw', db.tables, async () => {
    const { mine: m, lastValue } = await loadStock(db, dayNumber(now))
    if (m.test) return 0
    const chests = (await db.chests.toArray()).filter((c) => c.openedAt == null)
    const all = await db.treasures.toArray()
    const waiting = all.filter((t) => t.state === 'new')
    const crew = m.kumpel?.levels ?? []
    if (!chests.length && !waiting.length && !m.kumpel) return 0
    const total = Math.round(
      chests.reduce((a, c) => a + lastValue * CREW_REFUND.chest[c.tier], 0)
      + waiting.reduce((a, t) => a + treasureWorth(t, lastValue, keptItems(all)), 0)
      + crew.reduce((a, l) => a + lastValue * CREW_REFUND.perStage * (l + 1), 0),
    )
    for (const c of chests) await db.chests.update(c.id, { openedAt: now })
    for (const t of waiting) await db.treasures.update(t.id, { state: 'sold' })
    if (await db.mine.get('main')) await db.mine.put({ ...m, kumpel: undefined, money: cap(m.money + total) })
    return total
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

/* ---------- Geheimes Testmenü ---------- */

const TEST_SETS = 20

/** Der gemerkte echte Stand, beim ersten Mal neu angelegt. Nur innerhalb einer Transaktion. */
async function snapshot(db: AppDB, m: Mine): Promise<TestSnapshot> {
  return m.test ?? {
    money: m.money, earned: m.earned, ups: m.ups, depth: m.depth, shiftDay: m.shiftDay, kumpel: m.kumpel, crewOres: m.crewOres,
    sold: Object.fromEntries((await db.hauls.toArray()).filter((h) => h.soldFor != null).map((h) => [h.workoutId, h.soldFor!])),
    treasures: Object.fromEntries((await db.treasures.toArray()).map((t) => [t.id, t.state])),
  }
}

/** Setzt das Geld zum Testen. Zählt nicht als verdient. */
export async function testMoney(db: AppDB, change: (money: number) => number, today: number): Promise<void> {
  await db.transaction('rw', db.mine, db.hauls, db.treasures, async () => {
    const m = await getMine(db, today)
    await db.mine.put({ ...m, test: await snapshot(db, m), money: cap(change(m.money)) })
  })
}

/** Legt so viel Erz ins Lager, wie ein volles Workout mit den jetzigen Ausbauten bringt. */
export async function testOre(db: AppDB, today: number, seed = Date.now()): Promise<void> {
  await db.transaction('rw', db.mine, db.hauls, db.treasures, async () => {
    const m = await getMine(db, today)
    const test = await snapshot(db, m)
    const sets = Array.from({ length: TEST_SETS }, (_, i) => ({ id: i, loggedAt: seed + i, exerciseId: '', warmup: false }))
    const { ores } = haulOf({ share: 1 / BASE_DAYS_PER_WEEK, xpFactor: 1 }, sets, kindMult('erz', m.ups), m.depth, hasFurnace(m))
    await db.mine.put({ ...m, test: { ...test, ores: addBags(test.ores ?? {}, ores) } })
  })
}

/**
 * Zurück zum echten Stand. Workouts aus der Testzeit bleiben:
 * Was dabei verkauft wurde, liegt danach wieder im Lager.
 */
export async function endTest(db: AppDB, today: number): Promise<boolean> {
  return db.transaction('rw', db.mine, db.hauls, db.treasures, async () => {
    const { test, ...m } = await getMine(db, today)
    if (!test) return false
    const { sold, treasures, ores: _ores, level: _level, ...real } = test
    const hauls = await db.hauls.toArray()
    for (const h of hauls) {
      const { soldFor: _, ...rest } = h
      const was = sold[h.workoutId]
      await db.hauls.put(was == null ? rest : { ...rest, soldFor: was })
    }
    for (const t of await db.treasures.toArray()) {
      if (t.state === 'sold') await db.treasures.update(t.id, { state: treasures[t.id] ?? 'new' })
    }
    // Inzwischen gelöschte Workouts: ihr Erlös gehört nicht mehr dazu
    const left = new Set(hauls.map((h) => String(h.workoutId)))
    const gone = Object.entries(sold).reduce((a, [id, v]) => a + (left.has(id) ? 0 : v), 0)
    await db.mine.put({ ...m, ...real, kumpel: real.kumpel, crewOres: real.crewOres, money: cap(real.money - gone), earned: cap(real.earned - gone) })
    return true
  })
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
      const { ores } = haulOf(w, await db.sets.where('workoutId').equals(w.id!).toArray(), 1, 0)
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
