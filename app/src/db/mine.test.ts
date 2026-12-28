import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { dayNumber } from '../lib/date'
import { buildBackup, parseBackup, resetData, restoreBackup } from './backup'
import { createDb, type AppDB } from './db'
import { openChestNow } from './engagement'
import { testLevel, buyCrew, buyUpgrade, settleCrew, digDeeper, endTest, keepTreasure, loadStock, openMine, payDive, placeDive, retireRuns, sellAll, sellTreasure, testMoney, testOre } from './mine'
import { addSet, completeWorkout, createWorkout, isExtraWorkout, removeWorkout, startPrestige } from './progress'
import { levelFromXp } from '../game/level'
import { DEFAULT_SETTINGS } from './settings-defaults'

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
async function train(d: AppDB, at: number, kg = 80, rnd = () => 0.99) {
  const id = await createWorkout(d, 'Push', ['bankdruecken'], at)
  for (let i = 0; i < 6; i++) await addSet(d, { workoutId: id, exerciseId: 'bankdruecken', warmup: false, weightKg: kg, reps: 8 }, at + i * 60000)
  await completeWorkout(d, id, at + 600000, rnd)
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
  it('Mehrtraining bringt weder Erz noch Kiste', async () => {
    const d = await fresh()
    for (const x of [0, 1, 3, 4]) await train(d, T0 + x * DAY)
    const id = await train(d, T0 + 5 * DAY + 3600000, 80, () => 0)
    expect(await d.hauls.get(id)).toBeUndefined()
    expect(await d.chests.get(`mine:${id}`)).toBeUndefined()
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
  it('neue Schicht braucht Geld und Level, Prestige verschließt nichts', async () => {
    const d = await fresh()
    await openMine(d, T0)
    await d.mine.update('main', { money: 1e6 })
    expect(await digDeeper(d, D0)).toBe(false)
    await d.profile.update('main', { maxLevel: 3 })
    expect(await digDeeper(d, D0)).toBe(true)
    expect((await d.mine.get('main'))!.depth).toBe(1)
    expect(await digDeeper(d, D0)).toBe(false) // Eisen ab Level 4
  })
})

describe('Schätze', () => {
  it('Kiste gibt einen Schatz: behalten erhöht den Preis, später verkaufen geht einmal', async () => {
    const d = await fresh()
    const id = await train(d, T0, 80, () => 0)
    const out = (await openChestNow(d, `mine:${id}`, () => 0.5, T0))!
    expect(out.treasure).toMatchObject({ state: 'new', id: `mine:${id}` })
    const before = (await loadStock(d, D0)).mult
    await keepTreasure(d, out.treasure.id)
    expect((await loadStock(d, D0)).mult).toBeGreaterThan(before)
    const sale = (await sellTreasure(d, out.treasure.id, D0))!
    expect(sale.total).toBe(out.treasure.value)
    expect(await sellTreasure(d, out.treasure.id, D0)).toBeNull()
    expect((await loadStock(d, D0)).mult).toBe(before)
  })

  it('Behaltener Schatz wächst im Wert mit und fällt nie unter den Wert beim Fund', async () => {
    const d = await fresh()
    await train(d, T0)
    await d.treasures.bulkPut([
      { id: 'a', item: 'drachenei', foundAt: 1, value: 200, state: 'kept' },
      { id: 'b', item: 'drachenei', foundAt: 2, value: 1e9, state: 'kept' },
    ])
    await d.mine.update('main', { ups: { pick: 60 } })
    const a = (await sellTreasure(d, 'a', D0))!
    expect(a.total).toBeGreaterThan(200)
    expect(a.after - a.before).toBe(a.total)
    expect((await sellTreasure(d, 'b', D0))!.total).toBe(1e9)
  })

  it('Behalten und sofort verkaufen bringt nicht mehr als gleich verkaufen', async () => {
    for (const keep of [false, true]) {
      const d = await fresh()
      await train(d, T0)
      const { lastValue } = await loadStock(d, D0)
      await d.treasures.put({ id: 'a', item: 'drachenei', foundAt: 1, value: lastValue * 5, state: 'new' })
      if (keep) await keepTreasure(d, 'a')
      expect(Math.abs((await sellTreasure(d, 'a', D0))!.total - lastValue * 5)).toBeLessThanOrEqual(lastValue * 0.01 + 5)
    }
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
    await sellTreasure(d, 'a', D0)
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

describe('Tiefenbohrung', () => {
  it('bucht den Einsatz ab, nie mehr als vorhanden, und zählt Gewinne nicht als verdient', async () => {
    const d = await fresh()
    await d.mine.put({ id: 'main', money: 1000, earned: 1000, depth: 0, shiftDay: D0 })
    expect(await placeDive(d, 400, D0)).toBe(400)
    await payDive(d, 1200, D0)
    expect(await d.mine.get('main')).toMatchObject({ money: 1800, earned: 1000 })
    expect(await placeDive(d, 1e9, D0)).toBe(1800)
    expect(await placeDive(d, 5, D0)).toBe(0)
    expect((await d.mine.get('main'))!.money).toBe(0)
  })
})

describe('Kumpel', () => {
  it('werden bezahlt und schürfen Erz ins Lager, nur solange der Proviant reicht', async () => {
    const d = await fresh()
    await train(d, T0)
    await d.mine.update('main', { money: 1e9 })
    expect(await buyCrew(d, 'upgrade', T0 + DAY)).toBe(false)
    expect(await buyCrew(d, 'hire', T0 + DAY)).toBe(true)
    const before = (await d.mine.get('main'))!
    expect(before.kumpel).toEqual({ levels: [0], since: T0 + DAY })
    const c = await settleCrew(d, T0 + 30 * DAY)
    // Proviant reicht 3 Tage ab dem Training, gekauft wurde am zweiten
    expect(c.gained).toBeGreaterThan(c.perDay * 1.9)
    expect(c.gained).toBeLessThan(c.perDay * 2.1)
    expect((await d.mine.get('main'))!.crewOres!.kohle).toBeCloseTo(c.counts[0] * (c.gained / c.perDay))
    expect((await d.mine.get('main'))!.money).toBe(before.money)
    expect((await settleCrew(d, T0 + 40 * DAY)).gained).toBe(0)
  })

  it('verkaufen ihr Erz mit dem Lager, es zählt nicht als verdient', async () => {
    const d = await fresh()
    await train(d, T0)
    const own = (await loadStock(d, D0)).value
    await d.mine.update('main', { crewOres: { kohle: 10.5 } })
    const s = await loadStock(d, D0)
    expect(s.crew).toEqual({ kohle: 10 })
    expect(s.crewValue).toBeGreaterThan(0)
    const sale = (await sellAll(d, D0))!
    expect(sale.total).toBeCloseTo(own + s.crewValue)
    const m = (await d.mine.get('main'))!
    expect(m.earned).toBeCloseTo(own)
    expect(m.crewOres!.kohle).toBeCloseTo(0.5)
  })

  it('kosten ohne Gold nichts und kommen nicht', async () => {
    const d = await fresh()
    expect(await buyCrew(d, 'hire', T0)).toBe(false)
  })
})

describe('Testmenü: Level', () => {
  it('hebt aufs Maximum und gibt danach den echten Stand zurück, auch nach einem Prestige', async () => {
    const d = await fresh()
    await train(d, T0)
    const real = (await d.profile.get('main'))!
    const badges = await d.achievements.count()
    await testLevel(d, dayNumber(T0))
    expect(levelFromXp((await d.profile.get('main'))!.xp).isMax).toBe(true)
    expect(await startPrestige(d, T0 + DAY)).toBe(true)
    await endTest(d, dayNumber(T0))
    const after = (await d.profile.get('main'))!
    expect([after.xp, after.prestige]).toEqual([real.xp, real.prestige])
    expect(await d.achievements.count()).toBe(badges)
  })
})

describe('Testmenü: Kumpel', () => {
  it('sind im Testmodus auch ohne Training versorgt', async () => {
    const d = await fresh()
    await testMoney(d, () => 1e9, D0)
    expect(await buyCrew(d, 'hire', T0)).toBe(true)
    const c = await settleCrew(d, T0 + 10 * DAY)
    expect(c.gained).toBeCloseTo(c.perDay * 10)
    expect(c.fedUntil).toBeGreaterThan(T0 + 10 * DAY)
    await endTest(d, D0)
    expect((await d.mine.get('main'))!.kumpel).toBeUndefined()
  })
})
