import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { CARD_BY_ID } from '../config/draft'
import { dayNumber } from '../lib/date'
import { buildBackup, parseBackup, resetData, restoreBackup } from './backup'
import { createDb, type AppDB } from './db'
import { ensureDraft, pickCard, redrawOffer, setCardPlayed } from './draft'
import { luckState } from './engagement'
import { lightWorkoutIds } from './insights'
import { addSet, completeWorkout, createWorkout, removeWorkout } from './progress'
import { abandonRun, activeRun, bossCandidates, finishRun, pickRelic, pickReward, runsDone, startRun, tickRun } from './run'
import { DEFAULT_SETTINGS } from './settings-defaults'

let n = 0
const T0 = new Date(2026, 5, 8, 10).getTime() // Montag
const DAY = 86400000
const D0 = dayNumber(T0)
const PLAN = [0, 1, 3, 4]

async function fresh(): Promise<AppDB> {
  const d = createDb(`run-${n++}`)
  await d.settings.put({ ...DEFAULT_SETTINGS, trainingDays: PLAN })
  await d.profile.put({ id: 'main', xp: 0, createdAt: T0 })
  await d.planHistory.put({ day: 0, trainingDays: PLAN })
  return d
}
async function train(d: AppDB, day: number, kg = 80, reps = 5, card?: (offer: string[]) => string | undefined) {
  const at = T0 + day * DAY
  const id = await createWorkout(d, 'Push', ['bankdruecken'], at)
  if (card) {
    const pick = card((await ensureDraft(d, id, () => 0.3))!.offer)
    if (pick) {
      await pickCard(d, id, pick)
      await setCardPlayed(d, id, true)
    }
  }
  for (let i = 0; i < 4; i++) await addSet(d, { workoutId: id, exerciseId: 'bankdruecken', warmup: false, weightKg: kg, reps }, at + i * 60000)
  await completeWorkout(d, id, at + 600000, () => 0.99)
  return id
}
/** Eine Woche vorher trainieren, dann Run an Tag 0 starten. */
async function started() {
  const d = await fresh()
  await train(d, -7)
  const id = (await startRun(d, 'bankdruecken', D0, () => 0.1))!
  return { d, id, run: async () => (await d.runs.get(id))! }
}

describe('Run starten', () => {
  it('ohne trainierte Grundübung kein Boss, danach genau ein Run gleichzeitig', async () => {
    const d = await fresh()
    expect(await bossCandidates(d, D0)).toEqual([])
    expect(await startRun(d, 'bankdruecken', D0)).toBeNull()
    await train(d, -7)
    expect(await startRun(d, 'bankdruecken', D0)).not.toBeNull()
    expect(await startRun(d, 'bankdruecken', D0)).toBeNull()
  })
  it('trägt die leichte Woche in Woche 4 ein, ihre Gewichte zählen nicht als Grundlage', async () => {
    const { d, id } = await started()
    expect((await d.profile.get('main'))!.deloads).toEqual([{ from: D0 + 21, to: D0 + 27, run: id }])
    const light = await train(d, 21, 50)
    const normal = await train(d, 28, 80)
    const ids = await lightWorkoutIds(d)
    expect([ids.has(light), ids.has(normal)]).toEqual([true, false])
  })
  it('Boss ist die Bestleistung der letzten 12 Wochen, nicht ein alter Rekord', async () => {
    const d = await fresh()
    await train(d, -200, 120)
    await train(d, -7, 80)
    expect((await bossCandidates(d, D0))[0].best).toBeCloseTo(80 * (1 + 5 / 30))
  })
})

describe('Deck und Belohnungen', () => {
  it('Karten kommen aus dem Deck, Belohnung vergrößert es, nur einmal', async () => {
    const { d, id, run } = await started()
    let offer: string[] = []
    const w = await train(d, 0, 80, 5, (o) => ((offer = o), o[0]))
    const deck = (await run()).deck.map((c) => c.id)
    expect(offer.every((c) => deck.includes(c))).toBe(true)
    const reward = (await run()).rewards[0]
    expect(reward).toMatchObject({ workoutId: w })
    const fresh1 = reward.offer.find((o) => o.startsWith('new:'))!
    expect(await pickReward(d, id, w, 'new:quatsch')).toBe(false)
    expect(await pickReward(d, id, w, fresh1)).toBe(true)
    expect(await pickReward(d, id, w, reward.offer[1])).toBe(false)
    expect((await run()).deck.map((c) => c.id)).toContain(fresh1.slice(4))
  })
  it('mehrere offene Belohnungen: nichts doppelt, Verbesserungen nur für eigene Karten', async () => {
    const { d, run } = await started()
    for (const x of PLAN) await train(d, x)
    const all = (await run()).rewards.flatMap((r) => r.offer)
    expect(new Set(all).size).toBe(all.length)
    const own = (await run()).deck.map((c) => c.id)
    expect(all.filter((o) => o.startsWith('plus:')).every((o) => own.includes(o.slice(5)))).toBe(true)
  })
  it('verbesserte Karte zählt doppelt für die Glücksleiste', async () => {
    const { d, id, run } = await started()
    await d.runs.update(id, { deck: (await run()).deck.map((c) => ({ ...c, plus: true })) })
    const before = (await luckState(d)).points
    await train(d, 0, 80, 5, (o) => o[0])
    expect((await luckState(d)).points - before).toBe(1 + 2)
  })
  it('Mehrtraining bringt weder Belohnung noch Kombo', async () => {
    const { d, run } = await started()
    for (const x of PLAN) await train(d, x)
    const before = (await run()).rewards.length
    await train(d, 5, 80, 5, (o) => o[0])
    expect(before).toBe(4)
    expect((await run()).rewards).toHaveLength(4)
  })
  it('gelöschtes Workout: offene Belohnung verfällt, gewählte Karte bleibt', async () => {
    const { d, id, run } = await started()
    const a = await train(d, 0)
    const b = await train(d, 1)
    await pickReward(d, id, a, (await run()).rewards[0].offer[0])
    await removeWorkout(d, a)
    await removeWorkout(d, b)
    expect((await run()).rewards.map((r) => r.workoutId)).toEqual([a])
    expect((await run()).deck).toHaveLength(7)
  })
  it('leichte Woche: keine Karten, die mehr Anstrengung fordern', async () => {
    const { d, id, run } = await started()
    await d.runs.update(id, { deck: [...(await run()).deck, { id: 'zaeh' }, { id: 'sprinter' }] })
    const w = await createWorkout(d, 'Push', ['bankdruecken'], T0 + 22 * DAY)
    for (let i = 0; i < 25; i++) {
      await d.workouts.update(w, { draft: undefined })
      expect((await ensureDraft(d, w))!.offer.some((c) => CARD_BY_ID[c].hard)).toBe(false)
    }
  })
  it('Kombo: drei Karten eines Typs in einer Run-Woche geben eine Truhe, einmal je Woche', async () => {
    const { d, id } = await started()
    await d.runs.update(id, { deck: ['tempo', 'halt', 'gefuehl', 'tiefe', 'perfekt'].map((c) => ({ id: c })) })
    for (const x of [0, 1]) await train(d, x, 80, 5, (o) => o[0])
    expect(await d.chests.get(`combo:${id}:1`)).toBeUndefined()
    for (const x of [3, 4]) await train(d, x, 80, 5, (o) => o[0])
    expect(await d.chests.get(`combo:${id}:1`)).toMatchObject({ tier: 'wood', origin: 'combo' })
    expect((await d.chests.toArray()).filter((c) => c.origin === 'combo')).toHaveLength(1)
  })
})

describe('Relikte', () => {
  it('erstes zum Start, zweites ab Woche 3, nur aus dem Angebot', async () => {
    const { d, id, run } = await started()
    const offer = (await run()).relicOffers[0].offer
    expect(await pickRelic(d, id, 'quatsch')).toBe(false)
    expect(await pickRelic(d, id, offer[0])).toBe(true)
    await tickRun(d, D0 + 13)
    expect((await run()).relicOffers).toHaveLength(1)
    await tickRun(d, D0 + 14)
    await tickRun(d, D0 + 15)
    expect((await run()).relicOffers).toHaveLength(2)
    expect((await run()).relicOffers[1].offer).not.toContain(offer[0])
  })
  it('Fernglas zeigt 4 Karten, Zweiter Blick zieht genau einmal andere', async () => {
    const { d, id } = await started()
    const w = await createWorkout(d, 'Push', ['bankdruecken'], T0)
    const first = (await ensureDraft(d, w))!.offer
    expect(await redrawOffer(d, w)).toBe(false) // ohne Relikt
    await d.runs.update(id, { relics: ['zweiter-blick'] })
    expect(await redrawOffer(d, w)).toBe(true)
    expect((await d.workouts.get(w))!.draft!.offer.some((c) => first.includes(c))).toBe(false)
    expect(await redrawOffer(d, w)).toBe(false)
    await d.runs.update(id, { relics: ['fernglas'] })
    await d.workouts.update(w, { draft: undefined })
    expect((await ensureDraft(d, w))!.offer).toHaveLength(4)
  })
})

describe('Boss und Abschluss', () => {
  const block = async (d: AppDB) => { for (const wk of [0, 1]) for (const x of PLAN) await train(d, wk * 7 + x) }

  it('Sieg in der Boss-Woche: Goldtruhe, neue Karten, Run zu Ende', async () => {
    const { d, id, run } = await started()
    await block(d)
    expect(await finishRun(d, id, D0 + 15)).toBeNull() // noch keine Boss-Woche
    await train(d, 28, 82.5)
    const res = (await finishRun(d, id, D0 + 28))!
    expect(res).toMatchObject({ outcome: 'won', workouts: 9 })
    expect(res.unlocked.length).toBeGreaterThan(0)
    expect(await d.chests.get(`run:${id}`)).toMatchObject({ tier: 'gold', origin: 'run' })
    expect((await run()).endedDay).toBe(D0 + 28)
    expect(await runsDone(d)).toBe(1)
    expect(await startRun(d, 'bankdruecken', D0 + 29)).not.toBeNull()
  })
  it('eine Bestleistung vor der Boss-Woche besiegt den Boss nicht', async () => {
    const { d, id } = await started()
    await train(d, 14, 100)
    expect(await finishRun(d, id, D0 + 28)).toBeNull()
  })
  it('ohne Boss-Versuch endet der Run von selbst, trotzdem mit Truhe', async () => {
    const { d, id, run } = await started()
    await block(d)
    await tickRun(d, D0 + 34)
    expect((await run()).endedDay).toBeUndefined()
    await tickRun(d, D0 + 60)
    await tickRun(d, D0 + 61)
    expect((await run()).result).toMatchObject({ outcome: 'none', workouts: 8 })
    expect(await d.chests.get(`run:${id}`)).toMatchObject({ tier: 'wood' })
  })
  it('abgelaufener, noch nicht abgerechneter Run beeinflusst neue Workouts nicht', async () => {
    const { d, run } = await started()
    await train(d, 35)
    expect(await activeRun(d, D0 + 35)).toBeUndefined()
    expect((await run()).rewards).toHaveLength(0)
  })
  it('zu wenig trainiert: keine Truhe, keine Freischaltung, aber auch kein Verlust', async () => {
    const { d, id, run } = await started()
    await train(d, 0)
    await tickRun(d, D0 + 40)
    expect((await run()).result!.unlocked).toEqual([])
    expect(await d.chests.get(`run:${id}`)).toBeUndefined()
    expect(await runsDone(d)).toBe(0)
  })
  it('mit zu wenigen Einheiten kein vorzeitiger Abschluss, die Truhe bleibt erreichbar', async () => {
    const { d, id } = await started()
    await train(d, 28, 82.5)
    expect(await finishRun(d, id, D0 + 28)).toBeNull()
    for (const x of [21, 22, 24, 25]) await train(d, x, 50)
    expect((await finishRun(d, id, D0 + 28))!.outcome).toBe('won')
  })
  it('Abbrechen nimmt die geplante leichte Woche zurück und zählt nicht als geschafft', async () => {
    const { d, id } = await started()
    await abandonRun(d, id, D0 + 3)
    expect((await d.profile.get('main'))!.deloads).toEqual([])
    expect(await runsDone(d)).toBe(0)
    const e = await started()
    await abandonRun(e.d, e.id, D0 + 23)
    expect((await e.d.profile.get('main'))!.deloads![0].to).toBe(D0 + 22)
  })
  it('ein Run gibt keine XP', async () => {
    const { d, id } = await started()
    await block(d)
    await train(d, 28, 82.5)
    const xp = (await d.profile.get('main'))!.xp
    expect(await finishRun(d, id, D0 + 28)).not.toBeNull()
    expect((await d.profile.get('main'))!.xp).toBe(xp)
  })
})

it('Backup enthält Runs, Zurücksetzen löscht sie', async () => {
  const { d } = await started()
  const file = parseBackup(JSON.stringify(await buildBackup(d)))
  const d2 = createDb(`run-restore-${n++}`)
  await restoreBackup(d2, file)
  expect(await d2.runs.toArray()).toEqual(await d.runs.toArray())
  await resetData(d, 'progress')
  expect(await d.runs.count()).toBe(0)
})
