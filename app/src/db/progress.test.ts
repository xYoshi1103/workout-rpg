import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { createDb, type AppDB } from './db'
import { addSet, backfillXp, completeWorkout, createWorkout, ensurePlanHistory, removeSet, removeWorkout } from './progress'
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
const xp = async (d: AppDB) => (await d.profile.get('main'))!.xp
const logSum = async (d: AppDB) => (await d.xpLog.toArray()).reduce((a, e) => a + e.amount, 0)
const bench = (workoutId: number, weightKg = 80, reps = 8) => ({ workoutId, exerciseId: 'bankdruecken', warmup: false, weightKg, reps })

describe('XP-Verbuchung', () => {
  it('Satz, Rekord und Abschluss landen in Profil und Protokoll', async () => {
    const d = await fresh()
    const a = await createWorkout(d, 'Push', ['bankdruecken'], T0)
    for (let i = 0; i < 3; i++) expect((await addSet(d, bench(a), T0 + i * 1000)).prs).toEqual([])
    await completeWorkout(d, a, T0 + 60000)
    expect(await xp(d)).toBe(3 * 30 + 150)

    const b = await createWorkout(d, 'Push', ['bankdruecken'], T0 + DAY)
    const r = await addSet(d, bench(b, 82.5), T0 + DAY + 1)
    expect(r.prs[0].type).toBe('weight')
    expect(r.bigMoment).toBe(true)
    expect(r.xp.pr).toBe(75)
    const again = await addSet(d, bench(b, 85), T0 + DAY + 2)
    expect(again.prs.length).toBeGreaterThan(0)
    expect(again.bigMoment).toBe(false)
    expect(again.xp.pr).toBe(0)
    expect(await xp(d)).toBe(await logSum(d))
  })

  it('Löschen nimmt genau die vergebenen XP zurück', async () => {
    const d = await fresh()
    const a = await createWorkout(d, 'Push', [], T0)
    await addSet(d, bench(a), T0 + 1)
    const before = await xp(d)
    const r = await addSet(d, bench(a), T0 + 2)
    await removeSet(d, r.setId)
    expect(await xp(d)).toBe(before)
    await removeWorkout(d, a)
    expect(await xp(d)).toBe(0)
    expect(await d.xpLog.count()).toBe(0)
  })

  it('doppeltes Beenden zählt nur einmal, danach sind keine Sätze mehr möglich', async () => {
    const d = await fresh()
    const a = await createWorkout(d, 'Push', [], T0)
    for (let i = 0; i < 3; i++) await addSet(d, bench(a), T0 + i)
    await completeWorkout(d, a, T0 + 10)
    const x = await xp(d)
    expect(await completeWorkout(d, a, T0 + 20)).toBeNull()
    expect(await xp(d)).toBe(x)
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

describe('Quests und Abzeichen', () => {
  const heavy = (workoutId: number, i: number) => ({ ...bench(workoutId, 200, 10), loggedAt: 0, i })
  it('Tages-Quest gibt einmal XP, Abzeichen werden freigeschaltet', async () => {
    const d = await fresh()
    const a = await createWorkout(d, 'Push', ['bankdruecken'], T0)
    for (let i = 0; i < 4; i++) await addSet(d, heavy(a, i), T0 + i)
    const before = await xp(d)
    const r = await completeWorkout(d, a, T0 + 99)
    expect(r?.quests.map((q) => q.kind)).toEqual(['daily'])
    expect((await d.questLog.toArray())[0].id).toBe(`daily:${Math.floor(Date.UTC(2026, 5, 8) / 86400000)}`)
    expect((await xp(d)) - before).toBeGreaterThan(150 + 100) // Abschluss plus Quest
    expect(r?.achievements).toContain('w1')
    expect(await logSum(d)).toBe(await xp(d))
    expect((await d.xpLog.toArray()).filter((e) => e.source === 'quest')).toHaveLength(1)
  })
  it('Workout verwerfen nimmt Quest-XP und Abzeichen wieder zurück', async () => {
    const d = await fresh()
    const a = await createWorkout(d, 'Push', ['bankdruecken'], T0)
    for (let i = 0; i < 4; i++) await addSet(d, heavy(a, i), T0 + i)
    await completeWorkout(d, a, T0 + 99)
    await removeWorkout(d, a)
    expect(await xp(d)).toBe(0)
    expect(await d.questLog.count()).toBe(0)
    expect(await d.achievements.count()).toBe(0)
  })
  it('zu kurzes Workout löst keine Quest aus', async () => {
    const d = await fresh()
    const a = await createWorkout(d, 'Push', [], T0)
    await addSet(d, bench(a, 300, 20), T0 + 1)
    const r = await completeWorkout(d, a, T0 + 5)
    expect(r?.quests).toEqual([])
    expect(await d.achievements.count()).toBe(0)
  })
})

describe('Update von Phase 2 (DB v2)', () => {
  it('alte Workouts bekommen einmalig XP, nichts geht verloren', async () => {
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
    await backfillXp(d)
    await backfillXp(d)
    expect(await xp(d)).toBe(240)
    expect(await d.sets.count()).toBe(3)
    expect(await d.workouts.get(w as number)).toMatchObject({ counted: true, session: 'Push' })
  })
})
