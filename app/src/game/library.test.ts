import { beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { DELOAD } from '../config/balance'
import { getExercise, setCustomExercises } from '../config/exercises'
import { createDb } from '../db/db'
import { deleteCustomExercise, getTemplate, resetTemplate, saveCustomExercise, saveTemplate } from '../db/library'
import type { SetRecord } from '../db/types'
import { exerciseSeries, exerciseSummary, metricFor, weeklySeries } from './charts'
import { deloadAdvice } from './deload'
import { addUnique, draftToExercise, emptyDraft, makeExerciseId, moveItem, removeAt, replaceAt, validateDraft } from './library'
import type { HistoryWorkout } from './quests'
import { weekStart } from '../lib/date'

describe('Übungsliste bearbeiten', () => {
  const l = ['a', 'b', 'c']
  it('ersetzen, entfernen, verschieben, hinzufügen', () => {
    expect(replaceAt(l, 1, 'x')).toEqual(['a', 'x', 'c'])
    expect(replaceAt(l, 1, 'c')).toEqual(['a', 'c']) // keine Doppelten
    expect(replaceAt(l, 9, 'x')).toEqual(l)
    expect(removeAt(l, 0)).toEqual(['b', 'c'])
    expect(moveItem(l, 0, 1)).toEqual(['b', 'a', 'c'])
    expect(moveItem(l, 0, -1)).toEqual(l)
    expect(moveItem(l, 2, 1)).toEqual(l)
    expect(addUnique(l, 'b')).toEqual(l)
    expect(addUnique(l, 'd')).toEqual(['a', 'b', 'c', 'd'])
    expect(l).toEqual(['a', 'b', 'c']) // Original bleibt unberührt
  })
})

describe('Eigene Übungen', () => {
  it('Prüfung: Name, Dopplungen, Gewichte', () => {
    const d = { ...emptyDraft(), name: 'Kabelzug' }
    expect(validateDraft(d, [])).toBeNull()
    expect(validateDraft({ ...d, name: ' ' }, [])).toMatch(/Namen/)
    expect(validateDraft({ ...d, name: 'x'.repeat(41) }, [])).toMatch(/lang/)
    expect(validateDraft(d, ['kabelzug'])).toMatch(/schon/)
    expect(validateDraft({ ...d, startKg: -1 }, [])).toMatch(/negativ/)
    expect(validateDraft({ ...d, startKg: 9999 }, [])).toMatch(/hoch/)
  })
  it('IDs sind lesbar und eindeutig', () => {
    expect(makeExerciseId('Über Kopf Ströck!', new Set())).toBe('eigene-ueber-kopf-stroeck')
    expect(makeExerciseId('Test', new Set(['eigene-test', 'eigene-test-2']))).toBe('eigene-test-3')
    expect(makeExerciseId('!!!', new Set())).toBe('eigene-uebung')
  })
  it('Haltezeit-Übungen haben kein Gewicht', () => {
    const e = draftToExercise('x', { ...emptyDraft(), name: 'Hang', type: 'core', timed: true, startKg: 30, bodyKg: 20 })
    expect(e).toMatchObject({ timed: true, startKg: 0, stepKg: 0, custom: true })
    expect(e.bodyKg).toBeUndefined()
  })
})

describe('Eigene Übungen und Pläne in der Datenbank', () => {
  let n = 0
  const fresh = () => createDb(`lib-test-${++n}-${Math.random()}`)
  beforeEach(() => setCustomExercises([]))

  it('wird gespeichert, ist nachschlagbar und überlebt einen Neustart der Liste', async () => {
    const d = fresh()
    await saveCustomExercise(d, draftToExercise('eigene-kabel', { ...emptyDraft(), name: 'Kabelzug', group: 'Rücken' }))
    expect(getExercise('eigene-kabel')).toMatchObject({ name: 'Kabelzug', group: 'Rücken', custom: true })
    setCustomExercises([])
    expect(getExercise('eigene-kabel').name).toBe('eigene-kabel')
    const { syncCustomExercises } = await import('../db/library')
    await syncCustomExercises(d)
    expect(getExercise('eigene-kabel').name).toBe('Kabelzug')
  })

  it('Löschen nur ohne Verlauf und ohne Plan', async () => {
    const d = fresh()
    await saveCustomExercise(d, draftToExercise('eigene-a', { ...emptyDraft(), name: 'A' }))
    await saveCustomExercise(d, draftToExercise('eigene-b', { ...emptyDraft(), name: 'B' }))
    await saveTemplate(d, 'Push', ['eigene-b'])
    expect(await deleteCustomExercise(d, 'eigene-b')).toBe('in-use')
    expect(await deleteCustomExercise(d, 'eigene-a')).toBe('ok')
    expect(await d.customExercises.count()).toBe(1)
  })

  it('Plan: Standard, eigene Liste, Zurücksetzen', async () => {
    const d = fresh()
    const std = await getTemplate(d, 'Push')
    expect(std.length).toBeGreaterThan(0)
    await saveTemplate(d, 'Push', ['kniebeuge'])
    expect(await getTemplate(d, 'Push')).toEqual(['kniebeuge'])
    await resetTemplate(d, 'Push')
    expect(await getTemplate(d, 'Push')).toEqual(std)
    expect(await getTemplate(d, 'Eigener Name')).toEqual([])
  })

  it('Update von v4: alte Daten bleiben, neue Tabellen sind leer', async () => {
    const name = `mig-${Math.random()}`
    const { default: Dexie } = await import('dexie')
    const old = new Dexie(name)
    old.version(1).stores({ settings: 'id', profile: 'id' })
    old.version(2).stores({ workouts: '++id, startedAt', sets: '++id, workoutId, exerciseId, loggedAt' })
    old.version(3).stores({ planHistory: 'day', xpLog: '++id, at, workoutId, setId' })
    old.version(4).stores({ questLog: 'id, workoutId, completedAt', achievements: 'id, workoutId' })
    await old.open()
    await old.table('profile').put({ id: 'main', xp: 321, createdAt: 1 })
    old.close()
    const d = createDb(name)
    await d.open()
    expect((await d.profile.get('main'))?.xp).toBe(321)
    expect(await d.customExercises.count()).toBe(0)
    expect(await d.templates.count()).toBe(0)
    d.close()
  })
})

const set = (workoutId: number, p: Partial<SetRecord> = {}): SetRecord => ({
  workoutId, exerciseId: 'bankdruecken', loggedAt: workoutId * 1000, warmup: false, weightKg: 100, reps: 5, ...p,
})

describe('Diagramm-Daten', () => {
  it('Messgröße je Übung', () => {
    expect(metricFor('bankdruecken')).toBe('oneRm')
    expect(metricFor('klimmzuege')).toBe('reps')
    expect(metricFor('plank')).toBe('reps')
    expect(metricFor('lauf')).toBe('distance')
  })
  it('pro Einheit der beste Wert, Aufwärmsätze zählen nicht', () => {
    const s = exerciseSeries(
      [set(1, { weightKg: 60, reps: 10 }), set(1, { weightKg: 100, reps: 5, prs: ['weight'] }), set(1, { warmup: true, weightKg: 500 }), set(2, { weightKg: 105, reps: 5 })],
      'oneRm',
    )
    expect(s).toHaveLength(2)
    expect(s[0]).toMatchObject({ workoutId: 1, pr: true })
    expect(s[0].value).toBeCloseTo(100 * (1 + 5 / 30))
    expect(s[1].value).toBeGreaterThan(s[0].value)
  })
  it('Zusammenfassung', () => {
    const sum = exerciseSummary([set(1), set(1, { prs: ['weight'] }), set(2, { weightKg: 110 })])
    expect(sum).toMatchObject({ sessions: 2, sets: 3, bestWeight: 110, prs: 1 })
    expect(sum.volumeKg).toBe(100 * 5 + 100 * 5 + 110 * 5)
  })
  it('Wochenreihe: richtige Wochen, nur gezählte Workouts, laufende Woche zuletzt', () => {
    const today = 20000
    const mon = weekStart(today)
    const h = (day: number, volumeKg: number, counted = true): HistoryWorkout => ({ day, session: 'Push', volumeKg, km: 2, counted })
    const w = weeklySeries([h(mon, 1000), h(mon + 1, 500), h(mon - 7, 700), h(mon - 70, 9), h(mon, 9999, false)], today, 4)
    expect(w).toHaveLength(4)
    expect(w[3]).toMatchObject({ weekStart: mon, volumeKg: 1500, workouts: 2, km: 4 })
    expect(w[2]).toMatchObject({ volumeKg: 700, workouts: 1 })
    expect(w[0].workouts).toBe(0)
  })
})

describe('Deload-Hinweis', () => {
  const week = (i: number, volumeKg: number, workouts = 3) => ({ weekStart: i * 7, volumeKg, km: 0, workouts })
  const steady = Array.from({ length: DELOAD.weeksBeforeHint + 1 }, (_, i) => week(i, 10000))

  it('kein Hinweis bei kurzer Historie', () => {
    expect(deloadAdvice({ weeks: steady.slice(-3), lifts: {}, today: 100 }).suggest).toBe(false)
  })
  it('Hinweis nach langer Dauerbelastung ohne leichte Woche', () => {
    const r = deloadAdvice({ weeks: steady, lifts: {}, today: 100 })
    expect(r.suggest).toBe(true)
    expect(r.reasons[0]).toMatch(/6 Wochen/)
  })
  it('kein Hinweis, wenn eine leichte Woche dabei war oder eine Woche ausfiel', () => {
    const light = steady.map((w, i) => (i === 2 ? { ...w, volumeKg: 4000 } : w))
    expect(deloadAdvice({ weeks: light, lifts: {}, today: 100 }).suggest).toBe(false)
    const gap = steady.map((w, i) => (i === 1 ? { ...w, workouts: 0, volumeKg: 0 } : w))
    expect(deloadAdvice({ weeks: gap, lifts: {}, today: 100 }).suggest).toBe(false)
  })
  it('die laufende Woche zählt nicht mit', () => {
    const r = deloadAdvice({ weeks: [...steady.slice(0, -1), week(9, 0, 0)], lifts: {}, today: 100 })
    expect(r.suggest).toBe(true)
  })
  it('Leistungsdelle bei mindestens zwei Grundübungen', () => {
    const drop = [100, 100, 100, 90, 90]
    const lifts = { a: drop, b: drop, c: [100, 100, 100, 100, 100] }
    const r = deloadAdvice({ weeks: steady.slice(-2), lifts, today: 100 })
    expect(r.suggest).toBe(true)
    expect(r.reasons[0]).toMatch(/2 Grundübungen/)
    expect(deloadAdvice({ weeks: steady.slice(-2), lifts: { a: drop, c: lifts.c }, today: 100 }).suggest).toBe(false)
    expect(deloadAdvice({ weeks: steady.slice(-2), lifts: { a: [100, 90], b: [100, 90] }, today: 100 }).suggest).toBe(false)
  })
  it('"Später" blendet den Hinweis aus', () => {
    expect(deloadAdvice({ weeks: steady, lifts: {}, today: 100, snoozedUntil: 110 }).suggest).toBe(false)
    expect(deloadAdvice({ weeks: steady, lifts: {}, today: 111, snoozedUntil: 110 }).suggest).toBe(true)
  })
})
