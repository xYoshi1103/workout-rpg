import { describe, expect, it } from 'vitest'
import type { SetRecord } from '../db/types'
import { chestForWorkout, chestTierFor, openChest } from './chest'
import { DROP_POOL } from './rewards'

const set = (exerciseId: string, weightKg: number, reps: number, extra: Partial<SetRecord> = {}): SetRecord =>
  ({ workoutId: 2, exerciseId, loggedAt: 2, warmup: false, weightKg, reps, ...extra })
const seq = (...v: number[]) => { let i = 0; return () => v[Math.min(i++, v.length - 1)] }

describe('Truhen-Stufe', () => {
  it('nach Größe des Sprungs', () => {
    expect(chestTierFor(0.001)).toBe('wood')
    expect(chestTierFor(0.02)).toBe('silver')
    expect(chestTierFor(0.049)).toBe('silver')
    expect(chestTierFor(0.05)).toBe('gold')
  })
})

describe('chestForWorkout', () => {
  const noRun = () => false
  const before = [set('bankdruecken', 60, 8, { workoutId: 1, loggedAt: 1 })]
  it('echter Rekord gibt eine Truhe nach Größe', () => {
    const mine = [set('bankdruecken', 70, 8, { prs: ['weight'] })]
    const c = chestForWorkout(mine, before, noRun)!
    expect(c.tier).toBe('gold')
    expect(c.exerciseId).toBe('bankdruecken')
    expect(c.improvement).toBeGreaterThan(0.15)
  })
  it('der größte Sprung entscheidet', () => {
    const mine = [set('bankdruecken', 61, 8, { prs: ['weight'] }), set('kniebeuge', 100, 5, { prs: ['weight'] })]
    const b2 = [...before, set('kniebeuge', 60, 5, { workoutId: 1, loggedAt: 1 })]
    expect(chestForWorkout(mine, b2, noRun)!.exerciseId).toBe('kniebeuge')
  })
  it('erster Satz einer Übung, Aufwärmen, Läufe und Sätze ohne Rekord geben nichts', () => {
    expect(chestForWorkout([set('neu', 50, 8, { prs: ['weight'] })], before, noRun)).toBeNull()
    expect(chestForWorkout([set('bankdruecken', 90, 8, { prs: ['weight'], warmup: true })], before, noRun)).toBeNull()
    expect(chestForWorkout([set('bankdruecken', 90, 8)], before, noRun)).toBeNull()
    expect(chestForWorkout([set('lauf', 0, 0, { prs: ['distance'] })], [set('lauf', 0, 0, { workoutId: 1 })], (id) => id === 'lauf')).toBeNull()
  })
  it('Körpergewicht: mehr Wiederholungen zählen', () => {
    const b = [set('klimmzuege', 0, 8, { workoutId: 1 })]
    expect(chestForWorkout([set('klimmzuege', 0, 9, { prs: ['reps'] })], b, noRun)!.tier).toBe('gold')
  })
})

describe('openChest', () => {
  const base = { owned: new Set<string>(), freezes: 0, shinable: ['bankdruecken', 'kniebeuge', 'rudern'] }
  it('Anzahl der Funde je Stufe', () => {
    expect(openChest({ ...base, tier: 'wood', rnd: Math.random })).toHaveLength(1)
    expect(openChest({ ...base, tier: 'silver', rnd: Math.random })).toHaveLength(2)
    expect(openChest({ ...base, tier: 'gold', rnd: Math.random })).toHaveLength(3)
  })
  it('Gold beginnt immer mit einem neuen Sammelstück', () => {
    for (let k = 0; k < 20; k++) {
      const loot = openChest({ ...base, tier: 'gold', rnd: Math.random })
      expect(DROP_POOL).toContain(loot[0])
    }
  })
  it('keine Dopplungen, nichts Bekanntes', () => {
    const owned = new Set(DROP_POOL.slice(0, DROP_POOL.length - 2))
    for (let k = 0; k < 30; k++) {
      const loot = openChest({ ...base, owned, tier: 'gold', rnd: Math.random })
      expect(new Set(loot.filter((x) => x !== 'freeze')).size).toBe(loot.filter((x) => x !== 'freeze').length)
      for (const x of loot) if (!x.startsWith('shine:') && x !== 'freeze') expect(owned.has(x)).toBe(false)
    }
  })
  it('Glanz nur für Übungen ohne Glanz, Freezes nur unter dem Vorrat', () => {
    const loot = openChest({ owned: new Set(DROP_POOL), freezes: 4, maxFreezes: 4, shinable: ['rudern'], tier: 'gold', rnd: Math.random })
    expect(loot).toEqual(['shine:rudern'])
  })
  it('alles gesammelt: leer', () => {
    expect(openChest({ owned: new Set(DROP_POOL), freezes: 9, maxFreezes: 4, shinable: [], tier: 'gold', rnd: Math.random })).toEqual([])
  })
  it('Zufall bestimmt die Art', () => {
    expect(openChest({ ...base, tier: 'wood', rnd: seq(0.0, 0.0) })[0]).toBe('shine:bankdruecken')
    expect(openChest({ ...base, tier: 'wood', rnd: seq(0.5, 0.0) })[0]).toBe(DROP_POOL[0])
    expect(openChest({ ...base, tier: 'wood', rnd: seq(0.99) })).toEqual(['freeze'])
  })
})
