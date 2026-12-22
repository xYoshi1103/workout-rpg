import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { buildBackup, parseBackup, resetData, restoreBackup } from './backup'
import { createDb, type AppDB } from './db'
import {
  addGoal, buyTalent, heroState, keepSpin, openChestNow, rerollSpin, resetTalents, rollSpin, settleEngagement, spinWheelNow,
} from './engagement'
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

describe('Glücksrad-Drehs', () => {
  it('ein geplantes Workout gibt genau einen Dreh', async () => {
    const d = await fresh()
    const id = await train(d, T0)
    const spins = await d.spins.toArray()
    expect(spins.filter((s) => s.source === 'workout')).toHaveLength(1)
    expect(spins[0].id).toBe(`workout:${id}`)
  })

  it('Mehrtraining (über dem Plan) gibt keinen Dreh', async () => {
    const d = await fresh()
    for (const x of [0, 1, 3, 4]) await train(d, T0 + x * DAY)
    const before = await d.spins.count()
    await train(d, T0 + 5 * DAY + 3600000)
    expect(await d.spins.count()).toBe(before)
  })

  it('Drehen: Gewinn wird gebucht, Dreh ist verbraucht', async () => {
    const d = await fresh()
    await train(d, T0)
    const out = await spinWheelNow(d, () => 0.1, T0 + DAY)
    expect(out?.result.kind).toBe('c')
    const prize = out!.result.prize
    expect((await d.unlocks.toArray()).some((u) => u.item === prize)).toBe(true)
    expect((await d.spins.toArray()).every((s) => s.spunAt != null)).toBe(true)
    expect(await spinWheelNow(d, () => 0.1, T0 + DAY)).toBeNull()
  })

  it('Talentpunkt-Treffer erhöht die Punkte', async () => {
    const d = await fresh()
    await train(d, T0)
    await spinWheelNow(d, () => 0.95, T0 + DAY)
    const hits = (await d.spins.toArray()).filter((s) => s.prize === 'talent').length
    expect(hits).toBe(1)
    expect(heroState(1, hits, []).left).toBe(1)
  })

  it('Garantie: nach vier Nieten ein Sammelstück', async () => {
    const d = await fresh()
    for (let i = 0; i < 5; i++) await d.spins.add({ id: `t${i}`, source: 'workout', earnedAt: i })
    const kinds: string[] = []
    for (let i = 0; i < 5; i++) kinds.push((await spinWheelNow(d, () => 0.95, 100 + i))!.result.kind)
    expect(kinds).toEqual(['t', 't', 't', 't', 'c'])
  })

  it('Workout löschen: offener Dreh verfällt, gedrehter bleibt samt Gewinn', async () => {
    const d = await fresh()
    const a = await train(d, T0)
    const b = await train(d, T0 + DAY)
    await spinWheelNow(d, () => 0.1, T0 + 2 * DAY) // ältester = Workout a
    await removeWorkout(d, a)
    await removeWorkout(d, b)
    const left = await d.spins.toArray()
    expect(left).toHaveLength(1)
    expect(left[0].prize).toBeDefined()
    expect(await d.unlocks.count()).toBeGreaterThan(0)
  })

  it('Spins geben keine XP', async () => {
    const d = await fresh()
    await train(d, T0)
    const xp = (await d.profile.get('main'))!.xp
    await spinWheelNow(d, () => 0.1, T0 + DAY)
    expect((await d.profile.get('main'))!.xp).toBe(xp)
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

  it('Etappen geben je einen Dreh, jeder nur einmal; Ziel erreicht wird vermerkt', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    await addGoal(d, 'bankdruecken', 80)
    await train(d, T0 + DAY, 70) // Etappen 65 und 70
    let goalSpins = (await d.spins.toArray()).filter((s) => s.source === 'goal')
    expect(goalSpins.map((s) => s.id).sort()).toEqual([`goal:1:0`, `goal:1:1`])
    await train(d, T0 + 3 * DAY, 80)
    goalSpins = (await d.spins.toArray()).filter((s) => s.source === 'goal')
    expect(goalSpins).toHaveLength(4)
    expect((await d.goals.toArray())[0].reachedAt).toBeDefined()
    await settleEngagement(d, (await d.workouts.toArray())[0], T0 + 9 * DAY, false)
    expect((await d.spins.toArray()).filter((s) => s.source === 'goal')).toHaveLength(4)
  })

  it('höchstens fünf aktive Ziele', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    for (let i = 0; i < 5; i++) await d.goals.add({ exerciseId: 'x' + i, startKg: 0, targetKg: 10, createdAt: 1 })
    expect(await addGoal(d, 'bankdruecken', 100)).toBe(false)
  })
})

describe('Behalten oder nochmal drehen', () => {
  it('erster Wurf wird gespeichert, aber nicht gebucht; derselbe kommt zurück', async () => {
    const d = await fresh()
    await train(d, T0)
    const a = await rollSpin(d, () => 0.1, T0 + DAY)
    expect(a?.result.kind).toBe('c')
    expect((await d.unlocks.toArray()).some((u) => u.item === a!.result.prize)).toBe(false)
    // Seite verlassen und zurückkommen: kein neuer Wurf, selbes Ergebnis
    const again = await rollSpin(d, () => 0.95, T0 + DAY)
    expect(again?.result).toEqual(a?.result)
  })

  it('behalten bucht den ersten Wurf', async () => {
    const d = await fresh()
    await train(d, T0)
    const a = await rollSpin(d, () => 0.1, T0 + DAY)
    const kept = await keepSpin(d, a!.spinId, T0 + DAY)
    expect(kept).toEqual(a!.result)
    expect((await d.unlocks.toArray()).some((u) => u.item === a!.result.prize)).toBe(true)
    const spin = (await d.spins.toArray())[0]
    expect(spin.prize).toBe(a!.result.prize)
    expect(spin.rolled).toBeUndefined()
    expect(await keepSpin(d, a!.spinId)).toBeNull() // nur einmal
  })

  it('nochmal drehen: der zweite Wurf gilt, der erste verfällt', async () => {
    const d = await fresh()
    await train(d, T0)
    const a = await rollSpin(d, () => 0.1, T0 + DAY) // Fund
    const second = await rerollSpin(d, a!.spinId, () => 0.95, T0 + DAY) // Talentpunkt
    expect(second?.kind).toBe('t')
    const spin = (await d.spins.toArray())[0]
    expect(spin.prize).toBe('talent')
    expect(spin.rerolled).toBe(true)
    expect(spin.skipped).toBe(a!.result.prize)
    expect((await d.unlocks.toArray()).some((u) => u.item === a!.result.prize)).toBe(false)
    expect(await rerollSpin(d, a!.spinId)).toBeNull() // kein dritter Wurf
  })

  it('ohne Wurf gibt es nichts zu behalten', async () => {
    const d = await fresh()
    await train(d, T0)
    const open = (await d.spins.toArray())[0]
    expect(await keepSpin(d, open.id)).toBeNull()
    expect(await rerollSpin(d, open.id)).toBeNull()
  })
})

describe('Rekord-Truhen', () => {
  it('Rekord im Plan-Workout gibt eine Truhe, der erste Satz nicht', async () => {
    const d = await fresh()
    const first = await train(d, T0, 60)
    expect(await d.chests.count()).toBe(0) // keine Vorleistung, kein Rekord
    const id = await train(d, T0 + DAY, 70)
    const chests = await d.chests.toArray()
    expect(chests).toHaveLength(1)
    expect(chests[0]).toMatchObject({ id: `chest:${id}`, workoutId: id, exerciseId: 'bankdruecken', tier: 'gold' })
    expect(first).not.toBe(id)
  })

  it('kein Rekord, keine Truhe', async () => {
    const d = await fresh()
    await train(d, T0, 70)
    await train(d, T0 + DAY, 60)
    expect(await d.chests.count()).toBe(0)
  })

  it('Mehrtraining gibt keine Truhe', async () => {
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

  it('Workout löschen: wartende Truhe verfällt, geöffnete bleibt samt Funden', async () => {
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

  it('Backup und Zurücksetzen enthalten Truhen', async () => {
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
  it('nach 10 geplanten Workouts kommt eine garantierte Goldtruhe, ohne Rekord', async () => {
    const d = await fresh()
    for (let w = 0; w < 3; w++) for (const x of [0, 1, 3, 4]) await train(d, T0 + w * 7 * DAY + x * DAY, 80)
    const chests = await d.chests.toArray()
    expect(chests.filter((c) => c.origin === 'luck')).toHaveLength(1)
    expect(chests[0]).toMatchObject({ id: 'luck:1', tier: 'gold', origin: 'luck' })
    const { luckState } = await import('./engagement')
    const st = await luckState(d)
    expect(st.points).toBe(12)
    expect(st.filled).toBe(2)
  })

  it('Mehrtraining füllt die Leiste nicht', async () => {
    const d = await fresh()
    for (const x of [0, 1, 3, 4]) await train(d, T0 + x * DAY, 80)
    const { luckState } = await import('./engagement')
    const before = (await luckState(d)).points
    await train(d, T0 + 5 * DAY + 3600000, 80)
    expect((await luckState(d)).points).toBe(before)
  })

  it('Rekord-Truhen geben Zusatzpunkte', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    await train(d, T0 + DAY, 70) // Goldtruhe: +1 Workout +3 Bonus
    const { luckState } = await import('./engagement')
    expect((await luckState(d)).points).toBe(1 + 1 + 3)
  })
})

describe('Meilenstein-Jackpot', () => {
  it('Level 25 gibt einmalig einen Jackpot-Dreh und eine Goldtruhe', async () => {
    const d = await fresh(totalXpForLevel(25) + 10)
    await train(d, T0, 80)
    await train(d, T0 + DAY, 80)
    const spins = (await d.spins.toArray()).filter((s) => s.source === 'milestone')
    expect(spins).toHaveLength(1)
    expect(spins[0].id).toBe('milestone:0:25')
    const chest = await d.chests.get('milestone:0:25')
    expect(chest).toMatchObject({ tier: 'gold', origin: 'milestone' })
  })

  it('der Jackpot-Dreh zahlt immer ein Sammelstück', async () => {
    const d = await fresh(totalXpForLevel(25) + 10)
    await train(d, T0, 80)
    await d.spins.filter((s) => s.source !== 'milestone').delete() // nur der Jackpot bleibt offen
    const out = await spinWheelNow(d, () => 0.99) // 0.99 würde sonst Talent treffen
    expect(out?.result.kind).toBe('c')
  })

  it('unter Level 25 gibt es keinen Jackpot', async () => {
    const d = await fresh(0)
    await train(d, T0, 80)
    expect((await d.spins.toArray()).some((s) => s.source === 'milestone')).toBe(false)
  })
})

describe('Talente', () => {
  it('Kauf braucht Punkte und Voraussetzung, Neuverteilung ist gratis', async () => {
    const d = await fresh(0)
    await d.profile.update('main', { maxLevel: 10 }) // 2 Punkte
    expect(await buyTalent(d, 'luck2')).toBe(false) // Voraussetzung fehlt
    expect(await buyTalent(d, 'luck1')).toBe(true)
    expect(await buyTalent(d, 'luck1')).toBe(false) // schon vorhanden
    expect(await buyTalent(d, 'collector1')).toBe(true)
    expect(await buyTalent(d, 'collector2')).toBe(false) // keine Punkte mehr
    await resetTalents(d)
    expect((await d.profile.get('main'))!.talents).toEqual([])
    expect(await buyTalent(d, 'collector1')).toBe(true)
  })

  it('Doppel-Dreh: Rekord im Plan-Workout gibt einen Extra-Dreh', async () => {
    const d = await fresh()
    await d.profile.update('main', { talents: ['luck1', 'double'] })
    await train(d, T0, 60)
    const id = await train(d, T0 + DAY, 70) // schwerer als je zuvor = Rekord
    expect((await d.spins.get(`pr:${id}`))?.source).toBe('pr')
  })

  it('Ohne Talent kein Extra-Dreh', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    const id = await train(d, T0 + DAY, 70)
    expect(await d.spins.get(`pr:${id}`)).toBeUndefined()
  })

})

describe('Sicherung und Zurücksetzen', () => {
  it('Backup enthält Ziele und Drehs', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    await addGoal(d, 'bankdruecken', 100)
    const file = parseBackup(JSON.stringify(await buildBackup(d)))
    const d2 = createDb(`eng-restore-${n++}`)
    await restoreBackup(d2, file)
    expect(await d2.goals.count()).toBe(1)
    expect(await d2.spins.count()).toBe(await d.spins.count())
  })

  it('Fortschritt zurücksetzen leert Ziele und Drehs, Talente weg', async () => {
    const d = await fresh()
    await train(d, T0, 60)
    await d.profile.update('main', { talents: ['luck1'] })
    await resetData(d, 'progress')
    expect(await d.spins.count()).toBe(0)
    expect(await d.goals.count()).toBe(0)
    expect((await d.profile.get('main'))!.talents).toBeUndefined()
  })
})
