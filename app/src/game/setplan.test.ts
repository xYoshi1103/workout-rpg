import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { EXERCISES, SESSION_TEMPLATES } from '../config/exercises'
import { MUSCLES, SETPLAN, TRAINS, type MuscleId } from '../config/muscles'
import { DEFAULT_SETTINGS } from '../db/settings-defaults'
import { createDb } from '../db/db'
import { loadPlans, resetTemplate, saveTemplate } from '../db/library'
import { haulOf } from './mine'
import { alreadyWarm } from './warmup'
import { computeSetXp, setEquivalents, workoutCounts } from './xp'
import { autoSets, generatePlan, muscleFrequency, muscleSets, nextOpen, planMinutes, planName, postpone } from './setplan'

const rest = { compound: 150, isolation: 75, core: 60 }
const rng = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const all = MUSCLES.map((m) => m.id)

describe('Sätze je Plan', () => {
  it('jede eingebaute Kraftübung hat ihre Muskeln', () => {
    for (const e of EXERCISES) if (e.type !== 'run' && e.group !== 'Mobility') expect(TRAINS[e.id], e.id).toBeTruthy()
    for (const id of Object.keys(TRAINS)) expect(EXERCISES.some((e) => e.id === id), id).toBe(true)
  })
  it('bleibt in den Grenzen, je Übung, je Muskel und je Einheit', () => {
    for (const rot of [['Push', 'Pull', 'Beine'], ['Ganzkörper'], ['Oberkörper', 'Unterkörper']]) {
      for (const days of [1, 2, 3, 4, 5, 6, 7]) {
        const f = muscleFrequency(rot, SESSION_TEMPLATES, days)
        for (const s of rot) {
          const sets = autoSets(SESSION_TEMPLATES[s], 'muscle', f)
          const items = SESSION_TEMPLATES[s].map((id) => ({ id, sets: sets[id] }))
          for (const x of items) {
            expect(x.sets).toBeGreaterThanOrEqual(SETPLAN.minSets)
            expect(x.sets).toBeLessThanOrEqual(SETPLAN.maxSets)
          }
          expect(items.reduce((a, x) => a + x.sets, 0)).toBeLessThanOrEqual(SETPLAN.maxPerSession)
          for (const n of muscleSets(items).values()) expect(n).toBeLessThanOrEqual(SETPLAN.sessionCap)
        }
      }
    }
  })
  it('öfter trainieren und Halten brauchen weniger Sätze je Einheit', () => {
    const total = (days: number, goal: 'muscle' | 'maintain') =>
      Object.values(autoSets(SESSION_TEMPLATES.Push, goal, muscleFrequency(['Push', 'Pull', 'Beine'], SESSION_TEMPLATES, days))).reduce((a, b) => a + b, 0)
    expect(total(6, 'muscle')).toBeLessThan(total(3, 'muscle'))
    expect(total(3, 'maintain')).toBeLessThan(total(3, 'muscle'))
  })
  it('Hilfsmuskeln zählen halb', () => {
    const m = muscleSets([{ id: 'bankdruecken', sets: 4 }])
    expect([m.get('brust'), m.get('trizeps'), m.get('schultern')]).toEqual([4, 2, 2])
  })
  it('ein Lauf bleibt ein Lauf', () => {
    expect(autoSets(['lauf'], 'muscle', () => 1)).toEqual({ lauf: 1 })
  })
})

describe('Aufwärmen', () => {
  it('nur bei der ersten schweren Übung für einen Muskel', () => {
    expect(alreadyWarm('bankdruecken', [])).toBe(false)
    expect(alreadyWarm('schraegbank', ['bankdruecken'])).toBe(true)
    expect(alreadyWarm('schulterdruecken', ['bankdruecken'])).toBe(false)
    expect(alreadyWarm('beinpresse', ['kniebeuge'])).toBe(true)
    expect(alreadyWarm('rdl', ['kniebeuge'])).toBe(false) // Oberschenkel hinten ist noch kalt
  })
})

describe('Übung später machen', () => {
  const ids = ['a', 'b', 'c', 'd']
  it('wandert hinter die nächste offene Übung', () => {
    expect(postpone(ids, 0, () => true)).toEqual(['b', 'a', 'c', 'd'])
    expect(postpone(ids, 0, (x) => x !== 'b')).toEqual(['b', 'c', 'a', 'd'])
    expect(postpone(ids, 3, (x) => x === 'b' || x === 'd')).toEqual(['a', 'b', 'd', 'c'])
    expect(postpone(ids, 1, (x) => x === 'b')).toEqual(ids)
  })
  it('nextOpen sucht erst vorwärts, dann von vorn', () => {
    expect(nextOpen(ids, 1, () => true)).toBe(2)
    expect(nextOpen(ids, 3, (x) => x === 'b')).toBe(1)
    expect(nextOpen(ids, 1, (x) => x === 'b')).toBe(-1)
  })
})

describe('Plan-Generator', () => {
  it('hält Zeit und Grenzen ein und doppelt keine Übung', () => {
    const picks: MuscleId[][] = [...all.map((m) => [m]), ['brust', 'schultern', 'trizeps'], ['ruecken', 'bizeps'], ['quads', 'hams', 'po', 'waden'], all]
    for (const muscles of picks) for (const minutes of [30, 45, 60]) for (const perWeek of [1, 2, 3]) for (let seed = 1; seed < 6; seed++) {
      const g = generatePlan({ muscles, minutes, perWeek, goal: 'muscle', rest }, rng(seed * 991))
      expect(g.items.length).toBeGreaterThan(0)
      expect(new Set(g.items.map((x) => TRAINS[x.id].move)).size).toBe(g.items.length)
      expect(planMinutes(g.items, rest)).toBeLessThanOrEqual(minutes)
      const got = muscleSets(g.items)
      for (const m of muscles) expect(got.has(m) || g.missing.includes(m)).toBe(true)
      for (const x of g.items) expect(TRAINS[x.id].main.some((m) => muscles.includes(m))).toBe(true)
      if (muscles.length < 4) expect(g.missing).toEqual([])
    }
  })
  it('Neu mischen bringt andere Übungen', () => {
    const w = { muscles: ['brust', 'trizeps'] as MuscleId[], minutes: 45, perWeek: 2, goal: 'muscle' as const, rest }
    const seen = new Set(Array.from({ length: 10 }, (_, i) => generatePlan(w, rng(i * 77 + 5)).items.map((x) => x.id).join()))
    expect(seen.size).toBeGreaterThan(3)
  })
  it('Cardio kommt zuletzt, teilt sich die Zeit und passt ins Zeitbudget', () => {
    const w = { muscles: ['brust', 'trizeps'] as MuscleId[], minutes: 45, perWeek: 2, goal: 'muscle' as const, rest }
    const g = generatePlan({ ...w, cardio: { ids: ['fahrrad', 'laufband'], minutes: 20 } }, rng(7))
    expect(g.items.slice(-2)).toEqual([{ id: 'fahrrad', sets: 1, min: 10 }, { id: 'laufband', sets: 1, min: 10 }])
    expect(g.items.length).toBeGreaterThan(2)
    expect(planMinutes(g.items, rest)).toBeLessThanOrEqual(45)
    const only = generatePlan({ ...w, muscles: [], minutes: 30, cardio: { ids: ['crosstrainer'], minutes: 10 } }, rng(7))
    expect(only).toEqual({ items: [{ id: 'crosstrainer', sets: 1, min: 30 }], missing: [] })
    expect(planMinutes(only.items, rest)).toBe(30)
  })
  it('offenes Cardio bleibt offen und nimmt dem Krafttraining nicht die Zeit', () => {
    const w = { muscles: ['brust'] as MuscleId[], minutes: 45, perWeek: 2, goal: 'muscle' as const, rest }
    const g = generatePlan({ ...w, cardio: { ids: ['fahrrad'], minutes: 185 } }, rng(7))
    expect(g.items[g.items.length - 1]).toMatchObject({ id: 'fahrrad', min: 185 })
    expect(g.items.length).toBeGreaterThan(1)
  })
  it('Cardio am Gerät ist so viel wert wie ein gleich langer Lauf', () => {
    const bike = { warmup: false, weightKg: 0, reps: 0, durationSec: 1200 }
    const run = { ...bike, distanceKm: 20 / 6 }
    expect(setEquivalents(bike)).toBe(setEquivalents(run))
    expect(workoutCounts([bike])).toBe(true)
    expect(workoutCounts([{ ...bike, durationSec: 300 }])).toBe(false)
    const ore = (s: object) => haulOf({ share: 0.25, xpFactor: 1 }, [{ id: 1, loggedAt: 1, exerciseId: 'x', warmup: false, ...s }], 1, 0).ores
    expect(ore(bike)).toEqual(ore(run))
    const past = { ...bike, id: 1, workoutId: 1, exerciseId: 'fahrrad', loggedAt: 1 }
    const xp = computeSetXp({ set: { ...bike, workoutId: 2, loggedAt: 2 }, bodyKg: 0, history: [past], workoutSets: [], factor: 1, streakMult: 1, comebackMult: 1, hasPr: false, exerciseId: 'fahrrad' })
    expect(xp.total).toBe(450)
  })
  it('Namen', () => {
    expect(planName(['brust'], true)).toBe('Brust + Cardio')
    expect(planName([], true)).toBe('Cardio')
    expect(planName(['trizeps', 'brust'])).toBe('Brust, Trizeps')
    expect(planName(all)).toBe('Alles')
  })
})

describe('Pläne in der Datenbank', () => {
  it('eigene Sätze, zusätzlicher Plan und Löschen', async () => {
    const d = createDb(`plan-${Math.random()}`)
    const s = { ...DEFAULT_SETTINGS, focus: 'gym' as const, split: 'ppl' as const }
    expect((await loadPlans(d, s)).map((p) => p.session)).toEqual(['Push', 'Pull', 'Beine'])
    await saveTemplate(d, 'Push', ['dips', 'seitheben'], { dips: 5 })
    await saveTemplate(d, 'Arme', ['bizepscurls'], { bizepscurls: 4 }, true)
    await saveTemplate(d, 'Arme', ['bizepscurls', 'hammercurls'], { bizepscurls: 4, hammercurls: 2 })
    const plans = await loadPlans(d, s)
    expect(plans.find((p) => p.session === 'Push')).toMatchObject({ items: [{ id: 'dips', sets: 5 }, { id: 'seitheben', sets: 3 }], fixedSets: true, own: false })
    expect(plans.find((p) => p.session === 'Arme')).toMatchObject({ own: true, items: [{ id: 'bizepscurls', sets: 4 }, { id: 'hammercurls', sets: 2 }] })
    await saveTemplate(d, 'Push', ['dips'])
    expect((await loadPlans(d, s))[0].fixedSets).toBe(false)
    await resetTemplate(d, 'Arme')
    expect((await loadPlans(d, s)).some((p) => p.session === 'Arme')).toBe(false)
  })
})
