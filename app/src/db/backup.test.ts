import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { backupDue, backupFileName, buildBackup, parseBackup, resetData, restoreBackup } from './backup'
import { SCHEMA_VERSION, createDb } from './db'
import { DEFAULT_SETTINGS } from './settings-defaults'

let n = 0
const fresh = () => createDb(`test-${Date.now()}-${n++}`)

describe('Datenbank-Migration', () => {
  it('SCHEMA_VERSION entspricht der hoechsten version()', async () => {
    const d = fresh()
    await d.open()
    expect(Math.round(d.verno)).toBe(SCHEMA_VERSION)
    d.close()
  })

  it('v1-Daten bleiben beim Update auf v2 erhalten', async () => {
    const name = `migr-${Date.now()}`
    const old = new Dexie(name)
    old.version(1).stores({ settings: 'id', profile: 'id' })
    await old.table('settings').put({ ...DEFAULT_SETTINGS, onboarded: true, split: 'fullbody' })
    await old.table('profile').put({ id: 'main', xp: 4321, createdAt: 1 })
    old.close()

    const d = createDb(name)
    await d.open()
    expect((await d.settings.get('main'))?.split).toBe('fullbody')
    expect((await d.profile.get('main'))?.xp).toBe(4321)
    expect(await d.sets.count()).toBe(0)
    d.close()
  })
})

describe('Körperwerte in der Sicherung', () => {
  it('sind dabei, eine ältere Sicherung löscht sie nicht, Fortschritt zurücksetzen auch nicht', async () => {
    const a = fresh(), b = fresh()
    await a.body.put({ day: 100, weightKg: 80.5, waistCm: 90 })
    const file = await buildBackup(a)
    await restoreBackup(b, parseBackup(JSON.stringify(file)))
    expect(await b.body.toArray()).toEqual([{ day: 100, weightKg: 80.5, waistCm: 90 }])
    const old = { ...file, schemaVersion: 11, tables: { ...file.tables } }
    delete old.tables.body
    await restoreBackup(b, parseBackup(JSON.stringify(old)))
    expect(await b.body.count()).toBe(1)
    await resetData(b, 'progress')
    expect(await b.body.count()).toBe(1)
    await resetData(b, 'all')
    expect(await b.body.count()).toBe(0)
  })
})

describe('Backup', () => {
  it('Export -> Import stellt alles wieder her', async () => {
    const a = fresh()
    await a.settings.put({ ...DEFAULT_SETTINGS, onboarded: true })
    await a.profile.put({ id: 'main', xp: 999, createdAt: 5 })
    const wid = await a.workouts.add({ startedAt: 1, endedAt: 2, session: 'Push', exerciseIds: ['bankdruecken'] })
    await a.sets.add({ workoutId: wid, exerciseId: 'bankdruecken', loggedAt: 3, warmup: false, weightKg: 100, reps: 5 })

    const text = JSON.stringify(await buildBackup(a))
    const b = fresh()
    await restoreBackup(b, parseBackup(text))

    expect((await b.profile.get('main'))?.xp).toBe(999)
    expect(await b.workouts.count()).toBe(1)
    const s = await b.sets.toArray()
    expect(s).toHaveLength(1)
    expect(s[0].weightKg).toBe(100)
    expect(s[0].workoutId).toBe(wid)
  })

  it('ersetzt vorhandene Daten komplett', async () => {
    const a = fresh()
    await a.profile.put({ id: 'main', xp: 10, createdAt: 1 })
    const backup = await buildBackup(a)
    const b = fresh()
    await b.workouts.add({ startedAt: 1, session: 'X', exerciseIds: [] })
    await restoreBackup(b, backup)
    expect(await b.workouts.count()).toBe(0)
    expect((await b.profile.get('main'))?.xp).toBe(10)
  })

  it('lehnt falsche, kaputte und zu neue Dateien ab', () => {
    expect(() => parseBackup('kein json')).toThrow(/JSON/)
    expect(() => parseBackup('{"foo":1}')).toThrow(/keine Workout-RPG/)
    expect(() => parseBackup(JSON.stringify({ app: 'workout-rpg', schemaVersion: SCHEMA_VERSION + 1, tables: {} }))).toThrow(/neueren/)
    expect(() => parseBackup(JSON.stringify({ app: 'workout-rpg', schemaVersion: 1, tables: { sets: 'x' } }))).toThrow(/beschädigt/)
  })

  it('akzeptiert Sicherungen aelterer Version (fehlende Tabellen = leer)', async () => {
    const f = parseBackup(JSON.stringify({ app: 'workout-rpg', schemaVersion: 1, exportedAt: 1, tables: { profile: [{ id: 'main', xp: 7, createdAt: 1 }] } }))
    const d = fresh()
    await restoreBackup(d, f)
    expect((await d.profile.get('main'))?.xp).toBe(7)
    expect(await d.settings.get('main')).toBeTruthy()
  })
})

describe('Fotos in der Sicherung', () => {
  const photo = { pose: 'front' as const, takenAt: 5, week: 1, image: new Blob([new Uint8Array([1, 2, 250])], { type: 'image/jpeg' }) }
  beforeAll(() => {
    // Node kennt keinen FileReader
    vi.stubGlobal('FileReader', class {
      result = ''
      onload = () => {}
      readAsDataURL(b: Blob) { void b.arrayBuffer().then((x) => { this.result = `data:${b.type};base64,${btoa(String.fromCharCode(...new Uint8Array(x)))}`; this.onload() }) }
    })
  })
  // fake-indexeddb kann keine Blobs klonen, darum wird die Tabelle hier nur nachgestellt
  it('sind nur auf Wunsch dabei', async () => {
    const d = fresh()
    vi.spyOn(d.photos, 'toArray').mockResolvedValue([{ id: 1, ...photo }] as never)
    expect((await buildBackup(d)).tables.photos).toBeUndefined()
    expect((await buildBackup(d, 1, true)).tables.photos).toEqual([{ id: 1, pose: 'front', takenAt: 5, week: 1, image: 'data:image/jpeg;base64,AQL6' }])
  })
  it('eine Sicherung ohne Fotos lässt die auf dem Handy in Ruhe, eine mit Fotos ersetzt sie', async () => {
    const d = fresh()
    await d.photos.put({ id: 1, pose: 'back', takenAt: 1, image: 'alt' as never })
    const file = await buildBackup(d)
    await restoreBackup(d, file)
    expect(await d.photos.count()).toBe(1)
    await restoreBackup(d, { ...file, tables: { ...file.tables, photos: [{ id: 4, pose: 'front', takenAt: 5, image: 'data:image/jpeg;base64,AQL6' }] } })
    expect((await d.photos.toArray()).map((p) => p.id)).toEqual([4])
    await resetData(d, 'progress')
    expect(await d.photos.count()).toBe(1)
  })
})

describe('Zurücksetzen', () => {
  const seed = async () => {
    const d = fresh()
    await d.settings.put({ ...DEFAULT_SETTINGS, onboarded: true, focus: 'run' })
    await d.profile.put({ id: 'main', xp: 5000, createdAt: 1 })
    await d.workouts.add({ startedAt: 1, session: 'A', exerciseIds: [] })
    await d.sets.add({ workoutId: 1, exerciseId: 'x', warmup: false, weightKg: 50, reps: 5, loggedAt: 1 })
    await d.xpLog.add({ at: 1, source: 'set', amount: 10 } as never)
    await d.customExercises.put({ id: 'c1' } as never)
    return d
  }

  it('Fortschritt: Workouts und XP weg, Einstellungen und eigene Übungen bleiben', async () => {
    const d = await seed()
    await resetData(d, 'progress')
    expect(await d.workouts.count()).toBe(0)
    expect(await d.sets.count()).toBe(0)
    expect(await d.xpLog.count()).toBe(0)
    expect((await d.profile.get('main'))?.xp).toBe(0)
    const s = await d.settings.get('main')
    expect(s?.onboarded).toBe(true)
    expect(s?.focus).toBe('run')
    expect(await d.customExercises.count()).toBe(1)
  })

  it('Alles: auch Einstellungen weg, Einrichtung startet neu', async () => {
    const d = await seed()
    await resetData(d, 'all')
    expect(await d.workouts.count()).toBe(0)
    expect(await d.customExercises.count()).toBe(0)
    expect((await d.settings.get('main'))?.onboarded).toBe(false)
    expect((await d.profile.get('main'))?.xp).toBe(0)
  })
})

describe('Backup-Erinnerung', () => {
  const day = 86400000
  it('nur wenn es Daten gibt', () => {
    expect(backupDue(null, false, 14)).toBe(false)
    expect(backupDue(null, true, 14)).toBe(true)
  })
  it('nach Ablauf der Frist', () => {
    const now = 100 * day
    expect(backupDue(now - 10 * day, true, 14, now)).toBe(false)
    expect(backupDue(now - 15 * day, true, 14, now)).toBe(true)
  })
  it('Dateiname', () => {
    expect(backupFileName(new Date(2026, 11, 5))).toBe('workout-rpg-backup-2026-12-05.json')
  })
})
