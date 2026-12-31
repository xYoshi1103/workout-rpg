import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { dayNumber } from '../lib/date'
import { buildBackup, parseBackup, resetData, restoreBackup } from './backup'
import { createDb, type AppDB } from './db'
import { buyUpgrade, digDeeper, endTest, loadStock, openMine, retireExtras, retireRuns, sellAll, testMoney, testOre } from './mine'
import { loadProgram, pausedRun, startProgramWorkout } from './program'
import { addSet, completeWorkout, createWorkout, isExtraWorkout, removeWorkout } from './progress'
import { programOf, slotsOf } from '../game/program'
import { DEFAULT_SETTINGS } from './settings-defaults'

const SLOTS = slotsOf(programOf())

let n = 0
const T0 = new Date(2026, 5, 8, 10).getTime() // Montag
const DAY = 86400000
const D0 = dayNumber(T0)

async function fresh(): Promise<AppDB> {
  const d = createDb(`mine-${n++}`)
  await d.settings.put({ ...DEFAULT_SETTINGS, trainingDays: [0, 1, 3, 4] })
  await d.profile.put({ id: 'main', xp: 0, createdAt: T0 })
  await d.planHistory.put({ day: 0, trainingDays: [0, 1, 3, 4] })
  return d
}
async function train(d: AppDB, at: number, kg = 80) {
  const id = await createWorkout(d, 'Push', ['bankdruecken'], at)
  for (let i = 0; i < 6; i++) await addSet(d, { workoutId: id, exerciseId: 'bankdruecken', warmup: false, weightKg: kg, reps: 8 }, at + i * 60000)
  await completeWorkout(d, id, at + 600000)
  return id
}

describe('Erz und Verkauf', () => {
  it('Workout bringt Erz, Verkauf bringt Geld, genau einmal', async () => {
    const d = await fresh()
    await train(d, T0)
    const s = await loadStock(d, D0)
    expect(s.value).toBeGreaterThan(0)
    const sale = (await sellAll(d, D0))!
    expect(sale).toMatchObject({ before: 0, total: s.value, after: s.value })
    expect(await sellAll(d, D0)).toBeNull()
    expect(await d.mine.get('main')).toMatchObject({ money: s.value, earned: s.value })
  })
  it('zweimal gleichzeitig getippt: nur ein Verkauf', async () => {
    const d = await fresh()
    await train(d, T0)
    const out = await Promise.all([sellAll(d, D0), sellAll(d, D0)])
    expect(out.filter(Boolean)).toHaveLength(1)
  })
  it('Mehrtraining bringt kein Erz', async () => {
    const d = await fresh()
    for (const x of [0, 1, 3, 4]) await train(d, T0 + x * DAY)
    const id = await train(d, T0 + 5 * DAY + 3600000)
    expect(await d.hauls.get(id)).toBeUndefined()
  })
  it('gelöschtes Workout nimmt Erz oder Erlös mit, nie unter null', async () => {
    const d = await fresh()
    const a = await train(d, T0)
    const b = await train(d, T0 + DAY)
    await removeWorkout(d, a)
    expect((await loadStock(d, D0 + 1)).hauls).toHaveLength(1)
    await sellAll(d, D0 + 1)
    await d.mine.update('main', { money: 5 })
    await removeWorkout(d, b)
    expect((await d.mine.get('main'))!.money).toBe(0)
  })
  it('Ruhetage arbeiten weiter, abgerechnet nur einmal', async () => {
    const d = await fresh()
    await train(d, T0)
    await sellAll(d, D0)
    expect((await loadStock(d, D0 + 1)).restDays).toBe(0)
    expect((await loadStock(d, D0 + 3)).restDays).toBe(2)
    expect((await sellAll(d, D0 + 3))!.total).toBeGreaterThan(0)
    expect(await sellAll(d, D0 + 3)).toBeNull()
  })
})

describe('Ausbauten', () => {
  it('nur mit genug Geld', async () => {
    const d = await fresh()
    await openMine(d, T0)
    expect(await buyUpgrade(d, 'pick', D0)).toBeNull()
    await d.mine.update('main', { money: 1000 })
    expect(await buyUpgrade(d, 'ofen', D0)).toBeNull() // noch nicht entdeckt
    expect(await buyUpgrade(d, 'pick', D0)).toEqual({ from: 1, to: 2, unlocked: false })
    expect(await d.mine.get('main')).toMatchObject({ ups: { pick: 2, cart: 1 }, money: 1000 - 192 })
  })
  it('Max kauft so viel wie möglich und deckt den nächsten Ausbau auf', async () => {
    const d = await fresh()
    await openMine(d, T0)
    await d.mine.update('main', { money: 1e5 })
    const r = (await buyUpgrade(d, 'cart', D0, 'max'))!
    expect(r.to).toBeGreaterThan(5)
    expect(r.unlocked).toBe(true)
    expect((await d.mine.get('main'))!.money).toBeGreaterThanOrEqual(0)
    expect(await buyUpgrade(d, 'cart', D0, 'max')).toBeNull()
  })
  it('alte Mine wird umgerechnet, Geld und Schicht bleiben', async () => {
    const d = await fresh()
    await d.mine.put({ id: 'main', money: 5e4, earned: 9e4, pick: 5, cart: 3, depth: 2, shiftDay: D0 - 1 })
    const s = await loadStock(d, D0)
    expect(s.mine).toMatchObject({ money: 5e4, earned: 9e4, depth: 2 })
    expect(s.oreMult).toBeGreaterThanOrEqual(1.2 ** 5)
    expect(s.mult).toBeGreaterThanOrEqual(1.15 ** 3)
    await buyUpgrade(d, 'pick', D0)
    expect(await d.mine.get('main')).not.toHaveProperty('pick')
  })
  it('neue Schicht kostet nur Geld', async () => {
    const d = await fresh()
    await openMine(d, T0)
    expect(await digDeeper(d, D0)).toBe(false)
    await d.mine.update('main', { money: 1e4 })
    expect(await digDeeper(d, D0)).toBe(true)
    expect((await d.mine.get('main'))!.depth).toBe(1)
    expect(await digDeeper(d, D0)).toBe(false)
  })
})

describe('Testmenü', () => {
  it('Testgeld lässt sich ganz zurücknehmen, echtes Erz geht nicht verloren', async () => {
    const d = await fresh()
    await train(d, T0)
    await sellAll(d, D0)
    await d.treasures.put({ id: 'a', item: 'sattel', foundAt: 1, value: 50, state: 'kept' })
    const real = (await loadStock(d, D0)).mine
    await testMoney(d, (m) => m + 1e9, D0)
    expect((await loadStock(d, D0)).mine).toMatchObject({ money: real.money + 1e9, earned: real.earned })
    expect(await buyUpgrade(d, 'pick', D0, 'max')).not.toBeNull()
    await testMoney(d, (m) => m * 1000, D0)
    await train(d, T0 + DAY)
    await sellAll(d, D0 + 1)
    expect(await endTest(d, D0 + 1)).toBe(true)
    const after = await loadStock(d, D0 + 1)
    // Schläge auf den Riesenblock stammen aus echtem Training und bleiben
    expect(after.mine.blockHits).toBeGreaterThan(real.blockHits!)
    expect({ ...after.mine, blockHits: real.blockHits }).toEqual(real)
    expect(after.hauls.map((h) => h.soldFor != null)).toEqual([true, false])
    expect((await d.treasures.get('a'))!.state).toBe('kept')
    expect(await endTest(d, D0 + 1)).toBe(false)
  })

  it('Test-Erz lässt sich einmal verkaufen und verschwindet am Ende', async () => {
    const d = await fresh()
    await train(d, T0)
    await sellAll(d, D0)
    const real = (await loadStock(d, D0)).mine
    await testOre(d, D0, 1)
    await testOre(d, D0, 2)
    const full = await loadStock(d, D0)
    expect(full.mined.kohle).toBeGreaterThan(100)
    expect((await sellAll(d, D0))!.total).toBe(full.value)
    expect(await sellAll(d, D0)).toBeNull()
    await testOre(d, D0, 3)
    await endTest(d, D0)
    const after = await loadStock(d, D0)
    expect(after.mine).toEqual(real)
    expect(after.value).toBe(0)
  })
})

describe('Voller Wochenplan', () => {
  it('meldet sich nach der letzten geplanten Einheit und endet am Montag', async () => {
    const d = await fresh()
    for (const x of [0, 1, 3]) await train(d, T0 + x * DAY)
    expect(await isExtraWorkout(d, T0 + 4 * DAY)).toBe(false)
    await train(d, T0 + 4 * DAY)
    expect(await isExtraWorkout(d, T0 + 5 * DAY)).toBe(true)
    expect(await isExtraWorkout(d, T0 + 7 * DAY)).toBe(false)
  })
})

describe('Umstieg', () => {
  it('Daten aus Version 9 bleiben, alte Workouts bringen nachträglich Erz, nur einmal', async () => {
    const src = await fresh()
    await train(src, T0)
    const name = `mine-old-${n++}`
    const old = new Dexie(name)
    old.version(9).stores({ settings: 'id', profile: 'id', workouts: '++id, startedAt', sets: '++id, workoutId, exerciseId, loggedAt', runs: '++id' })
    await old.table('workouts').bulkPut(await src.workouts.toArray())
    await old.table('sets').bulkPut(await src.sets.toArray())
    await old.table('runs').put({ id: 1, startDay: D0, bossExerciseId: 'x', startBest: 1, deck: [], relics: [], relicOffers: [], rewards: [] })
    await old.table('profile').put({ id: 'main', xp: 5, createdAt: 1, deloads: [{ from: D0 + 21, to: D0 + 27, run: 1 }, { from: 1, to: 7 }] })
    old.close()
    const d = createDb(name)
    await retireRuns(d, D0 + 2)
    await openMine(d, T0 + 2 * DAY)
    await openMine(d, T0 + 2 * DAY)
    expect(await d.sets.count()).toBe(6)
    expect(await d.hauls.count()).toBe(1)
    expect((await d.runs.get(1))!.abandoned).toBe(true)
    expect((await d.profile.get('main'))!.deloads).toEqual([{ from: 1, to: 7 }])
  })
  it('Sicherung und Zurücksetzen umfassen die Mine', async () => {
    const d = await fresh()
    await train(d, T0)
    await sellAll(d, D0)
    const file = parseBackup(JSON.stringify(await buildBackup(d)))
    const money = (await d.mine.get('main'))!.money
    await resetData(d, 'progress')
    expect(await d.mine.count()).toBe(0)
    await restoreBackup(d, file)
    expect((await d.mine.get('main'))!.money).toBe(money)
    expect(await d.hauls.count()).toBe(1)
  })
})

describe('Umbau: ohne Kisten und Kumpel', () => {
  it('Offenes wird einmal zu Geld, Behaltenes und Kumpel-Erz bleiben', async () => {
    const d = await fresh()
    const id = await train(d, T0)
    await sellAll(d, D0)
    await d.chests.put({ id: 'c', tier: 'gold', earnedAt: 1, workoutId: id, exerciseId: 'x', improvement: 0 })
    await d.chests.put({ id: 'alt', tier: 'gold', earnedAt: 1, workoutId: id, exerciseId: 'x', improvement: 0, openedAt: 2 })
    await d.treasures.bulkPut([
      { id: 'a', item: 'drachenei', foundAt: 1, value: 500, state: 'new' },
      { id: 'b', item: 'elytra', foundAt: 1, value: 500, state: 'kept' },
    ])
    await d.mine.update('main', { kumpel: { levels: [0, 2], since: T0 }, crewOres: { kohle: 10.5 } })
    const before = await loadStock(d, D0)
    const got = await retireExtras(d, T0)
    // Goldkiste 2, Kumpel 1 + 3 Ausbeuten, dazu der Schatz
    expect(got).toBeGreaterThan(before.lastValue * 6)
    const after = await loadStock(d, D0)
    expect(after.mine.money).toBe(before.mine.money + got)
    expect(after.mine.earned).toBe(before.mine.earned)
    expect(after.mult).toBe(before.mult)
    expect(after.crew).toEqual({ kohle: 10 })
    expect(await d.chests.count()).toBe(2)
    expect(await retireExtras(d, T0)).toBe(0)
  })
  it('wartet, solange der Testmodus läuft', async () => {
    const d = await fresh()
    await train(d, T0)
    await d.mine.put({ id: 'main', money: 10, earned: 10, depth: 0, shiftDay: D0, ups: { pick: 1, cart: 1 }, kumpel: { levels: [0], since: T0 } })
    await testMoney(d, () => 1e9, D0)
    expect(await retireExtras(d, T0)).toBe(0)
    await endTest(d, D0)
    expect(await retireExtras(d, T0)).toBeGreaterThan(0)
  })
})

describe('10-Wochen-Programm', () => {
  const session = async (d: AppDB, at: number) => {
    const p = (await loadProgram(d, dayNumber(at)))!
    const id = await startProgramWorkout(d, p.start, p.next!, at)
    const w = (await d.workouts.get(id))!
    for (const x of w.exerciseIds) for (let k = 0; k < w.setGoals![x]; k++) await addSet(d, { workoutId: id, exerciseId: x, warmup: false, weightKg: 20, reps: 8 }, at + 1000)
    await completeWorkout(d, id, at + 3600000)
    return id
  }
  it('jede geplante Einheit bringt Erz, eine zweite am selben Tag nicht, volle Wochen heben den Preis', async () => {
    const d = await fresh()
    await d.settings.update('main', { program: { run: 7, day: D0 } })
    for (const s of SLOTS.slice(0, 9)) {
      const id = await session(d, T0 + s.offset * DAY)
      expect((await d.workouts.get(id))!.program).toEqual({ run: 7, slot: s.index })
      expect(await d.hauls.get(id)).toBeDefined()
    }
    const extra = await session(d, T0 + SLOTS[8].offset * DAY + 7200000)
    expect(await d.hauls.get(extra)).toBeUndefined()
    expect((await loadStock(d, D0 + 20)).weeks).toBe(2)
    // Anderer Plan: beginnt vorn, volle Wochen zählen weiter, der alte lässt sich fortsetzen
    const D1 = D0 + 28
    await d.settings.update('main', { program: { run: 8, day: D1, id: 'ganzkoerper' } })
    for (const k of [0, 2, 4]) {
      const id = await session(d, T0 + (28 + k) * DAY)
      expect((await d.workouts.get(id))!.program).toEqual({ run: 8, slot: k / 2, id: 'ganzkoerper' })
      expect(await d.hauls.get(id)).toBeDefined()
    }
    expect((await loadStock(d, D1 + 5)).weeks).toBe(3)
    // Am selben Tag gewechselt: das nächste Training kommt frühestens morgen
    await d.settings.update('main', { program: { run: 9, day: D1 + 4, id: 'ober-unter' } })
    expect((await loadProgram(d, D1 + 4))!.nextDay).toBe(D1 + 5)
    expect(await pausedRun(d, '10w', 8)).toEqual({ run: 7, done: 10 })
    expect(await pausedRun(d, 'ganzkoerper', 8)).toBeNull()
    expect(await pausedRun(d, 'ober-unter')).toBeNull()
  })
  it('ein ausgelassener Tag schiebt alles nach hinten', async () => {
    const d = await fresh()
    await d.settings.update('main', { program: { run: 7, day: D0 } })
    await session(d, T0)
    const p = (await loadProgram(d, D0 + 4))!
    expect(p.next).toMatchObject({ week: 1, session: 'Pull' })
    expect(p.nextDay).toBe(D0 + 4)
    expect(p.week).toBe(1)
  })
})
