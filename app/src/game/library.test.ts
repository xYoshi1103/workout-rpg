import { beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { getExercise, setCustomExercises } from '../config/exercises'
import { createDb } from '../db/db'
import { deleteCustomExercise, getTemplate, resetTemplate, saveCustomExercise, saveTemplate } from '../db/library'
import { addUnique, draftToExercise, emptyDraft, makeExerciseId, moveItem, removeAt, replaceAt, validateDraft } from './library'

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
