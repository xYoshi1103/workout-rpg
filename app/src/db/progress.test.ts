import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { createDb, type AppDB } from './db'
import { addSet, backfillWorkouts, completeWorkout, createWorkout, ensurePlanHistory, removeSet, removeWorkout } from './progress'
import { DEFAULT_SETTINGS } from './settings-defaults'

let n = 0
const T0 = new Date(2026, 5, 8, 10).getTime() // Montag
const DAY = 86400000

async function fresh(): Promise<AppDB> {
  const d = createDb(`prog-${n++}`)
  await d.settings.put(DEFAULT_SETTINGS)
  await d.profile.put({ id: 'main', xp: 0, createdAt: T0 })
  await d.planHistory.put({ day: 0, trainingDays: DEFAULT_SETTINGS.trainingDays })
  return d
}
const bench = (workoutId: number, weightKg = 80, reps = 8) => ({ workoutId, exerciseId: 'bankdruecken', warmup: false, weightKg, reps })

describe('Sätze und Rekorde', () => {
  it('erkennt Rekorde, nur der erste je Übung ist ein großer Moment', async () => {
    const d = await fresh()
    const a = await createWorkout(d, 'Push', ['bankdruecken'], T0)
    for (let i = 0; i < 3; i++) expect((await addSet(d, bench(a), T0 + i * 1000)).prs).toEqual([])
    expect(await completeWorkout(d, a, T0 + 60000)).toBe(true)
    const b = await createWorkout(d, 'Push', ['bankdruecken'], T0 + DAY)
    const r = await addSet(d, bench(b, 82.5), T0 + DAY + 1)
    expect(r.prs[0].type).toBe('weight')
    expect(r.bigMoment).toBe(true)
    const again = await addSet(d, bench(b, 85), T0 + DAY + 2)
    expect(again.prs.length).toBeGreaterThan(0)
    expect(again.bigMoment).toBe(false)
    await removeSet(d, again.setId)
    expect(await d.sets.count()).toBe(4)
    await removeWorkout(d, b)
    expect(await d.sets.count()).toBe(3)
  })

  it('doppeltes Beenden zählt nur einmal, danach sind keine Sätze mehr möglich', async () => {
    const d = await fresh()
    const a = await createWorkout(d, 'Push', [], T0)
    for (let i = 0; i < 3; i++) await addSet(d, bench(a), T0 + i)
    await completeWorkout(d, a, T0 + 10)
    expect(await completeWorkout(d, a, T0 + 20)).toBe(false)
    await expect(addSet(d, bench(a))).rejects.toThrow()
  })

  it('vergessenes Workout endet beim letzten Satz', async () => {
    const d = await fresh()
    const a = await createWorkout(d, 'Push', [], T0)
    await addSet(d, bench(a), T0 + 5000)
    await completeWorkout(d, a, T0 + DAY)
    expect((await d.workouts.get(a))?.endedAt).toBe(T0 + 5000)
  })
})

describe('Update von Phase 2 (DB v2)', () => {
  it('alte Workouts werden einmalig bewertet, nichts geht verloren', async () => {
    const name = `v2-${n++}`
    const old = new Dexie(name)
    old.version(1).stores({ settings: 'id', profile: 'id' })
    old.version(2).stores({ workouts: '++id, startedAt', sets: '++id, workoutId, exerciseId, loggedAt' })
    await old.table('settings').put(DEFAULT_SETTINGS)
    await old.table('profile').put({ id: 'main', xp: 0, createdAt: T0 })
    const w = await old.table('workouts').add({ startedAt: T0, endedAt: T0 + 9000, session: 'Push', exerciseIds: ['bankdruecken'] })
    for (let i = 0; i < 3; i++) await old.table('sets').add({ ...bench(w as number), loggedAt: T0 + i })
    old.close()

    const d = createDb(name)
    await ensurePlanHistory(d)
    await backfillWorkouts(d)
    await backfillWorkouts(d)
    expect(await d.sets.count()).toBe(3)
    expect(await d.workouts.get(w as number)).toMatchObject({ counted: true, session: 'Push' })
  })
})
