import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { buildBackup, parseBackup, resetData, restoreBackup } from './backup'
import { createDb, type AppDB } from './db'
import { addGoal, convertOpenSpins, luckState, openChestNow, settleEngagement } from './engagement'
import { totalXpForLevel } from '../game/level'
import { addSet, completeWorkout, createWorkout, removeWorkout } from './progress'
import { DEFAULT_SETTINGS } from './settings-defaults'

let n = 0
const T0 = new Date(2026, 5, 8, 10).getTime() // Montag
const DAY = 86400000

async function fresh(xp = 0): Promise<AppDB> {
  const d = createDb(`eng-${n++}`)
  await d.settings.put({ ...DEFAULT_SETTINGS, trainingDays: [0, 1, 3, 4] })
  await d.profile.put({ id: 'main', xp, createdAt: T0 })
  await d.planHistory.put({ day: 0, trainingDays: [0, 1, 3, 4] })
  return d
}
async function train(d: AppDB, at: number, kg = 80) {
  const id = await createWorkout(d, 'Push', ['bankdruecken'], at)
  for (let i = 0; i < 4; i++) await addSet(d, { workoutId: id, exerciseId: 'bankdruecken', warmup: false, weightKg: kg, reps: 8 }, at + i * 60000)
  await completeWorkout(d, id, at + 600000, () => 0.99)
  return id
}

describe('Plan-Workouts', () => {
  it('ein geplantes Workout wird vermerkt, es gibt keinen Dreh mehr', async () => {
    const d = await fresh()
    const id = await train(d, T0)
    expect((await d.workouts.get(id))!.planned).toBe(true)
    expect(await d.spins.count()).toBe(0)
  })

  it('Mehrtraining (über dem Plan) wird nicht als geplant vermerkt', async () => {
    const d = await fresh()
    for (const x of [0, 1, 3, 4]) await train(d, T0 + x * DAY)
    const extra = await train(d, T0 + 5 * DAY + 3600000)
    expect((await d.workouts.get(extra))!.planned).toBeFalsy()
  })

  it('Workouts geben keine XP für die Kisten', async () => {
    const d = await fresh()
    const id = await train(d, T0, 60)
    const before = (await d.profile.get('main'))!.xp
    await settleEngagement(d, (await d.workouts.get(id))!, T0 + DAY, true)
    expect((await d.profile.get('main'))!.xp).toBe(before)
  })
})

describe('Früheres Glücksrad', () => {
  it('offene Drehs werden einmalig zu Holzkisten', async () => {
    const d = await fresh()
    await d.spins.add({ id: 'goal:9:0', source: 'goal', earnedAt: 5 })
    await d.spins.add({ id: 'workout:7', source: 'workout', earnedAt: 6, workoutId: 7, rolled: { prize: 'freeze', kind: 'f', segment: 2 } })
    await d.spins.add({ id: 'workout:8', source: 'workout', earnedAt: 7, workoutId: 8, spunAt: 8, prize: 'freeze' })
    expect(await convertOpenSpins(d, 100)).toBe(2)
    const chests = await d.chests.toArray()
    expect(chests.map((c) => c.id).sort()).toEqual(['spin:goal:9:0', 'spin:workout:7'])
    expect(chests.every((c) => c.tier === 'wood' && c.origin === 'spin')).toBe(true)
    expect((await d.spins.get('workout:7'))).toMatchObject({ spunAt: 100, prize: 'chest' })
    expect((await d.spins.get('workout:7'))!.rolled).toBeUndefined()
    expect(await convertOpenSpins(d, 200)).toBe(0) // zweiter Lauf ändert nichts
    expect(await d.chests.count()).toBe(2)
  })

  it('alte Plan-Drehs zählen weiter für die Glücksleiste, ohne doppelt zu zählen', async () => {
    const d = await fresh()
    await d.spins.add({ id: 'workout:7', source: 'workout', earnedAt: 6, workoutId: 7, spunAt: 8, prize: 'talent' })
    await d.workouts.add({ id: 7, startedAt: T0, session: 'Push', exerciseIds: [], planned: true })
    await d.workouts.add({ id: 8, startedAt: T0 + DAY, session: 'Push', exerciseIds: [], planned: true })
    expect((await luckState(d)).points).toBe(2) // Workout 7 nur einmal, dazu Workout 8
  })

  it('eine Etappe, für die es früher schon einen Dreh gab, bringt keine zweite Belohnung', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    await addGoal(d, 'bankdruecken', 80)
    await d.spins.add({ id: 'goal:1:0', source: 'goal', earnedAt: 1, spunAt: 2, prize: 'freeze' })
    await train(d, T0 + DAY, 65) // Etappe 0 erreicht
    expect(await d.chests.get('goal:1:0')).toBeUndefined()
  })
})

describe('Ziele', () => {
  it('Ziel anlegen: Start ist dein bisheriges Bestgewicht, Ziel muss darüber liegen', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    expect(await addGoal(d, 'bankdruecken', 50)).toBe(false)
    expect(await addGoal(d, 'bankdruecken', 100)).toBe(true)
    const g = (await d.goals.toArray())[0]
    expect(g.startKg).toBe(60)
  })

  it('Etappen geben je eine Kiste, jede nur einmal; Ziel erreicht wird vermerkt', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    await addGoal(d, 'bankdruecken', 80)
    await train(d, T0 + DAY, 70) // Etappen 65 und 70
    const goalChests = async () => (await d.chests.toArray()).filter((c) => c.origin === 'goal')
    expect((await goalChests()).map((c) => c.id).sort()).toEqual([`goal:1:0`, `goal:1:1`])
    await train(d, T0 + 3 * DAY, 80)
    expect(await goalChests()).toHaveLength(4)
    expect((await d.goals.toArray())[0].reachedAt).toBeDefined()
    await settleEngagement(d, (await d.workouts.toArray())[0], T0 + 9 * DAY, false)
    expect(await goalChests()).toHaveLength(4)
  })

  it('höchstens fünf aktive Ziele', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    for (let i = 0; i < 5; i++) await d.goals.add({ exerciseId: 'x' + i, startKg: 0, targetKg: 10, createdAt: 1 })
    expect(await addGoal(d, 'bankdruecken', 100)).toBe(false)
  })
})

describe('Rekord-Kisten', () => {
  it('Rekord im Plan-Workout gibt eine Kiste, der erste Satz nicht', async () => {
    const d = await fresh()
    const first = await train(d, T0, 60)
    expect(await d.chests.count()).toBe(0) // keine Vorleistung, kein Rekord
    const id = await train(d, T0 + DAY, 70)
    const chests = await d.chests.toArray()
    expect(chests).toHaveLength(1)
    expect(chests[0]).toMatchObject({ id: `chest:${id}`, workoutId: id, exerciseId: 'bankdruecken', tier: 'gold' })
    expect(first).not.toBe(id)
  })

  it('kein Rekord, keine Kiste', async () => {
    const d = await fresh()
    await train(d, T0, 70)
    await train(d, T0 + DAY, 60)
    expect(await d.chests.count()).toBe(0)
  })

  it('Mehrtraining gibt keine Kiste', async () => {
    const d = await fresh()
    for (const [i, x] of [0, 1, 3, 4].entries()) await train(d, T0 + x * DAY, 60 + i)
    const before = await d.chests.count()
    await train(d, T0 + 5 * DAY + 3600000, 120)
    expect(await d.chests.count()).toBe(before)
  })

  it('öffnen bucht die Funde, nur einmal', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    const id = await train(d, T0 + DAY, 70)
    const out = await openChestNow(d, `chest:${id}`, () => 0.1, T0 + 2 * DAY)
    expect(out?.loot).toHaveLength(3)
    const items = (await d.unlocks.toArray()).map((u) => u.item)
    for (const l of out!.loot) expect(items).toContain(l)
    expect((await d.chests.get(`chest:${id}`))?.openedAt).toBe(T0 + 2 * DAY)
    expect(await openChestNow(d, `chest:${id}`)).toBeNull()
  })

  it('Glanz gilt nur für trainierte Übungen', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    await d.chests.add({ id: 'c', tier: 'wood', earnedAt: 1, workoutId: 1, exerciseId: 'bankdruecken', improvement: 0.01 })
    const out = await openChestNow(d, 'c', () => 0, T0 + DAY)
    expect(out?.loot).toEqual(['shine:bankdruecken'])
  })

  it('Workout löschen: wartende Kiste verfällt, geöffnete bleibt samt Funden', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    const a = await train(d, T0 + DAY, 70)
    const b = await train(d, T0 + 3 * DAY, 80)
    await openChestNow(d, `chest:${a}`, () => 0.1, T0 + 4 * DAY)
    await removeWorkout(d, a)
    await removeWorkout(d, b)
    const left = await d.chests.toArray()
    expect(left.map((c) => c.id)).toEqual([`chest:${a}`])
    expect(left[0].openedAt).toBeDefined()
  })

  it('Backup und Zurücksetzen enthalten Kisten', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    await train(d, T0 + DAY, 70)
    const file = parseBackup(JSON.stringify(await buildBackup(d)))
    expect(file.tables.chests).toHaveLength(1)
    await resetData(d, 'progress')
    expect(await d.chests.count()).toBe(0)
    await restoreBackup(d, file)
    expect(await d.chests.count()).toBe(1)
  })
})

describe('Glücksleiste', () => {
  it('nach 15 geplanten Workouts kommt eine garantierte Goldkiste, ohne Rekord', async () => {
    const d = await fresh()
    for (let w = 0; w < 4; w++) for (const x of [0, 1, 3, 4]) await train(d, T0 + w * 7 * DAY + x * DAY, 80)
    const chests = await d.chests.toArray()
    expect(chests.filter((c) => c.origin === 'luck')).toHaveLength(1)
    expect(chests.find((c) => c.origin === 'luck')).toMatchObject({ id: 'luck:1', tier: 'gold', origin: 'luck' })
    const { luckState } = await import('./engagement')
    const st = await luckState(d)
    expect(st.points).toBe(16)
    expect(st.filled).toBe(1)
  })
  it('alte Glückskisten zählen mit ihrem alten Preis, der Stand bleibt', async () => {
    const d = await fresh()
    for (let w = 0; w < 3; w++) for (const x of [0, 1, 3, 4]) await train(d, T0 + w * 7 * DAY + x * DAY, 80)
    await d.chests.put({ id: 'luck:1', tier: 'gold', earnedAt: 1, workoutId: 1, exerciseId: '', improvement: 0, origin: 'luck' })
    const { luckState } = await import('./engagement')
    expect((await luckState(d)).filled).toBe(2)
  })

  it('Mehrtraining füllt die Leiste nicht', async () => {
    const d = await fresh()
    for (const x of [0, 1, 3, 4]) await train(d, T0 + x * DAY, 80)
    const { luckState } = await import('./engagement')
    const before = (await luckState(d)).points
    await train(d, T0 + 5 * DAY + 3600000, 80)
    expect((await luckState(d)).points).toBe(before)
  })

  it('Rekord-Kisten geben Zusatzpunkte', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    await train(d, T0 + DAY, 70) // Goldkiste: +1 Workout +3 Bonus
    const { luckState } = await import('./engagement')
    expect((await luckState(d)).points).toBe(1 + 1 + 3)
  })
})

describe('Meilenstein-Jackpot', () => {
  it('Level 25 gibt einmalig eine Jackpot-Goldkiste, keinen Dreh', async () => {
    const d = await fresh(totalXpForLevel(25) + 10)
    await train(d, T0, 80)
    await train(d, T0 + DAY, 80)
    expect((await d.chests.toArray()).filter((c) => c.origin === 'milestone')).toHaveLength(1)
    expect(await d.chests.get('milestone:0:25')).toMatchObject({ tier: 'gold', origin: 'milestone' })
    expect(await d.spins.count()).toBe(0)
  })

  it('unter Level 25 gibt es keinen Jackpot', async () => {
    const d = await fresh(0)
    await train(d, T0, 80)
    expect((await d.chests.toArray()).some((c) => c.origin === 'milestone')).toBe(false)
  })

  it('der Jackpot lässt sich öffnen und zahlt drei Funde', async () => {
    const d = await fresh(totalXpForLevel(25) + 10)
    await train(d, T0, 80)
    const out = await openChestNow(d, 'milestone:0:25', () => 0.5, T0 + DAY)
    expect(out!.loot).toHaveLength(3)
  })
})

describe('Sicherung und Zurücksetzen', () => {
  it('Backup enthält Ziele, Kisten und alte Drehs', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    await addGoal(d, 'bankdruecken', 100)
    await d.spins.add({ id: 'workout:99', source: 'workout', earnedAt: 1, spunAt: 2, prize: 'freeze' })
    const file = parseBackup(JSON.stringify(await buildBackup(d)))
    const d2 = createDb(`eng-restore-${n++}`)
    await restoreBackup(d2, file)
    expect(await d2.goals.count()).toBe(1)
    expect(await d2.spins.count()).toBe(await d.spins.count())
  })

  it('Fortschritt zurücksetzen leert Ziele, Kisten und alte Drehs', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    await d.spins.add({ id: 'workout:99', source: 'workout', earnedAt: 1, spunAt: 2, prize: 'freeze' })
    await resetData(d, 'progress')
    expect(await d.spins.count()).toBe(0)
    expect(await d.goals.count()).toBe(0)
    expect(await d.chests.count()).toBe(0)
  })
})
