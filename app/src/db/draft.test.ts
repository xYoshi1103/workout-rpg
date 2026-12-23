import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createDb, type AppDB } from './db'
import { ensureDraft, pickCard, setCardPlayed, skipDraft } from './draft'
import { luckState } from './engagement'
import { addSet, completeWorkout, createWorkout } from './progress'
import { DEFAULT_SETTINGS } from './settings-defaults'

let n = 0
const T0 = new Date(2026, 5, 8, 10).getTime() // Montag
const DAY = 86400000

async function fresh(): Promise<AppDB> {
  const d = createDb(`draft-${n++}`)
  await d.settings.put({ ...DEFAULT_SETTINGS, trainingDays: [0, 1, 3, 4] })
  await d.profile.put({ id: 'main', xp: 0, createdAt: T0 })
  await d.planHistory.put({ day: 0, trainingDays: [0, 1, 3, 4] })
  return d
}
async function workout(d: AppDB, at: number, afterCreate?: (id: number) => Promise<void>) {
  const id = await createWorkout(d, 'Push', ['bankdruecken'], at)
  await afterCreate?.(id)
  for (let i = 0; i < 4; i++) await addSet(d, { workoutId: id, exerciseId: 'bankdruecken', warmup: false, weightKg: 80, reps: 8 }, at + i * 60000)
  await completeWorkout(d, id, at + 600000, () => 0.99)
  return id
}

describe('Draft-Karten (Datenbank)', () => {
  it('das Angebot steht fest: Neuladen würfelt nicht neu', async () => {
    const d = await fresh()
    const id = await createWorkout(d, 'Push', ['bankdruecken'], T0)
    const a = await ensureDraft(d, id, () => 0.1)
    const b = await ensureDraft(d, id, () => 0.9)
    expect(b).toEqual(a)
    expect(a!.offer).toHaveLength(3)
  })

  it('nur Karten aus dem Angebot, nur einmal wählbar', async () => {
    const d = await fresh()
    const id = await createWorkout(d, 'Push', ['bankdruecken'], T0)
    const { offer } = (await ensureDraft(d, id))!
    const outside = ['tempo', 'halt', 'gefuehl', 'atem', 'pausenprofi', 'zaeh'].find((c) => !offer.includes(c))!
    expect(await pickCard(d, id, outside)).toBe(false)
    expect(await pickCard(d, id, offer[0])).toBe(true)
    expect(await pickCard(d, id, offer[1])).toBe(false)
    expect((await d.workouts.get(id))!.draft!.picked).toBe(offer[0])
  })

  it('ohne Karte starten: überspringen, danach nichts mehr wählbar', async () => {
    const d = await fresh()
    const id = await createWorkout(d, 'Push', ['bankdruecken'], T0)
    const { offer } = (await ensureDraft(d, id))!
    await skipDraft(d, id)
    expect(await pickCard(d, id, offer[0])).toBe(false)
  })

  it('die letzte gespielte Karte kommt beim nächsten Workout nicht gleich wieder', async () => {
    const d = await fresh()
    const first = await createWorkout(d, 'Push', ['bankdruecken'], T0)
    const { offer } = (await ensureDraft(d, first))!
    await pickCard(d, first, offer[0])
    const second = await createWorkout(d, 'Push', ['bankdruecken'], T0 + DAY)
    for (let s = 0; s < 20; s++) {
      await d.workouts.update(second, { draft: undefined })
      const next = (await ensureDraft(d, second, () => Math.random()))!
      expect(next.offer).not.toContain(offer[0])
    }
  })

  it('erfüllte Karte im Plan-Workout gibt einen Punkt für die Glücksleiste', async () => {
    const d = await fresh()
    await workout(d, T0, async (id) => {
      const { offer } = (await ensureDraft(d, id))!
      await pickCard(d, id, offer[0])
      await setCardPlayed(d, id, true)
    })
    expect((await luckState(d)).points).toBe(2) // Workout + Karte
  })

  it('nicht bestätigt oder ohne Wahl: kein Zusatzpunkt', async () => {
    const d = await fresh()
    await workout(d, T0, async (id) => {
      const { offer } = (await ensureDraft(d, id))!
      await pickCard(d, id, offer[0])
    })
    await workout(d, T0 + DAY, async (id) => {
      await ensureDraft(d, id)
      await setCardPlayed(d, id, true) // ohne gewählte Karte wirkungslos
    })
    expect((await luckState(d)).points).toBe(2)
  })

  it('Mehrtraining: auch eine erfüllte Karte füllt die Leiste nicht', async () => {
    const d = await fresh()
    for (const x of [0, 1, 3, 4]) await workout(d, T0 + x * DAY)
    const before = (await luckState(d)).points
    await workout(d, T0 + 5 * DAY + 3600000, async (id) => {
      const { offer } = (await ensureDraft(d, id))!
      await pickCard(d, id, offer[0])
      await setCardPlayed(d, id, true)
    })
    expect((await luckState(d)).points).toBe(before)
  })
})
