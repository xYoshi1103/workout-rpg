import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { totalXpForLevel } from '../game/level'
import { dayNumber } from '../lib/date'
import { buildBackup, parseBackup, restoreBackup } from './backup'
import { createDb, type AppDB } from './db'
import { loadStreak } from './history'
import { addSet, completeWorkout, createWorkout, removeWorkout, startPrestige } from './progress'
import { seasonContext } from './seasons'
import { seasonState } from '../game/season'
import { DEFAULT_SETTINGS } from './settings-defaults'

let n = 0
const T0 = new Date(2026, 5, 8, 10).getTime() // Montag
const DAY = 86400000

async function fresh(xp = 0): Promise<AppDB> {
  const d = createDb(`season-${n++}`)
  await d.settings.put({ ...DEFAULT_SETTINGS, trainingDays: [0, 1, 3, 4] })
  await d.profile.put({ id: 'main', xp, createdAt: T0 })
  await d.planHistory.put({ day: 0, trainingDays: [0, 1, 3, 4] })
  return d
}
async function train(d: AppDB, at: number, rnd = () => 0.99) {
  const id = await createWorkout(d, 'Push', ['bankdruecken'], at)
  for (let i = 0; i < 4; i++) await addSet(d, { workoutId: id, exerciseId: 'bankdruecken', warmup: false, weightKg: 80, reps: 8 }, at + i * 60000)
  await completeWorkout(d, id, at + 600000, rnd)
  return id
}
const dates = (week: number) => [0, 1, 3, 4].map((x) => T0 + (week * 7 + x) * DAY)

describe('Saison-Verbuchung', () => {
  it('zehn Planwochen besiegen den Boss, jede Belohnung gibt es genau einmal', async () => {
    const d = await fresh()
    for (let w = 0; w < 10; w++) for (const at of dates(w)) await train(d, at)
    const state = seasonState(await seasonContext(d, dayNumber(T0 + 60 * DAY)))
    expect(state.defeated).toBe(true)
    const stages = (await d.unlocks.toArray()).filter((u) => u.id.startsWith('stage:0:'))
    expect(stages.map((s) => s.item)).toEqual(expect.arrayContaining(['title:frost', 'emblem:frost', 'theme:frost', 'badge:0']))
    expect(stages).toHaveLength(5)
    expect(await d.achievements.get('sea1')).toBeDefined()
    // Saisons geben keine XP
    expect((await d.questLog.toArray()).filter((q) => q.kind === 'season').every((q) => q.xp === 0)).toBe(true)
    const log = (await d.xpLog.toArray()).reduce((a, e) => a + e.amount, 0)
    expect((await d.profile.get('main'))!.xp).toBe(log)
  }, 60000)

  it('Löschen nimmt Fund und Saison-Belohnung zurück', async () => {
    const d = await fresh()
    const id = await train(d, T0, () => 0)
    expect(await d.unlocks.get(`drop:${id}`)).toBeDefined()
    await removeWorkout(d, id)
    expect(await d.unlocks.count()).toBe(0)
    expect((await d.profile.get('main'))!.xp).toBe(0)
  })

  it('erste Planwoche bringt sicher einen Fund', async () => {
    const d = await fresh()
    for (const at of dates(0)) await train(d, at)
    expect((await d.unlocks.toArray()).filter((u) => u.id.startsWith('drop:'))).toHaveLength(1)
  })

  it('nach einer Pause gibt es einmal ein Willkommensgeschenk, das als Freeze zählt', async () => {
    const d = await fresh()
    await train(d, T0)
    const back = T0 + 28 * DAY
    await train(d, back)
    await train(d, back + DAY)
    const gifts = (await d.unlocks.toArray()).filter((u) => u.id.startsWith('comeback:'))
    expect(gifts).toHaveLength(1)
    const days = [dayNumber(back), dayNumber(back + DAY)]
    const withGift = (await loadStreak(d, days, dayNumber(back + DAY))).freezes
    await d.unlocks.clear()
    expect(withGift).toBeGreaterThan((await loadStreak(d, days, dayNumber(back + DAY))).freezes)
  })
})

describe('Prestige', () => {
  it('geht erst ab Level 100, behält Überschuss und alle Daten, gibt danach Bonus-XP', async () => {
    const low = await fresh(1000)
    expect(await startPrestige(low)).toBe(false)

    const d = await fresh(totalXpForLevel(100) + 500)
    await train(d, T0)
    const before = (await d.profile.get('main'))!.xp
    expect(await startPrestige(d, T0 + DAY)).toBe(true)
    const p = (await d.profile.get('main'))!
    expect(p.xp).toBe(before - totalXpForLevel(100))
    expect(p.prestige).toBe(1)
    expect(await d.workouts.count()).toBe(1)
    expect(await d.achievements.get('pre1')).toBeDefined()
    expect(await startPrestige(d)).toBe(false)

    await train(d, T0 + 3 * DAY)
    expect((await d.xpLog.toArray()).some((e) => e.source === 'prestigeBonus' && e.amount > 0)).toBe(true)
  })
})

it('Backup enthält Sammelstücke und Prestige', async () => {
  const d = await fresh()
  await train(d, T0, () => 0)
  await d.profile.update('main', { prestige: 2, theme: 'frost' })
  const items = await d.unlocks.toArray()
  expect(items.length).toBeGreaterThan(0)
  const file = parseBackup(JSON.stringify(await buildBackup(d)))
  const other = await fresh()
  await restoreBackup(other, file)
  expect(await other.unlocks.toArray()).toEqual(items)
  expect(await other.profile.get('main')).toMatchObject({ prestige: 2, theme: 'frost' })
})

it('Migration v5 nach v6 behält alle Daten', async () => {
  const name = `mig6-${n++}`
  const old = new Dexie(name)
  old.version(5).stores({
    settings: 'id', profile: 'id', workouts: '++id, startedAt', sets: '++id, workoutId, exerciseId, loggedAt',
    planHistory: 'day', xpLog: '++id, workoutId, setId, at', questLog: 'id, workoutId, completedAt', achievements: 'id, workoutId',
    customExercises: 'id', templates: 'session',
  })
  await old.open()
  await old.table('profile').put({ id: 'main', xp: 4321, createdAt: T0 })
  await old.table('workouts').add({ startedAt: T0, session: 'Push', exerciseIds: [], endedAt: T0 + 1, counted: true })
  old.close()
  const d = createDb(name)
  expect((await d.profile.get('main'))!.xp).toBe(4321)
  expect(await d.workouts.count()).toBe(1)
  expect(await d.unlocks.count()).toBe(0)
  d.close()
})
