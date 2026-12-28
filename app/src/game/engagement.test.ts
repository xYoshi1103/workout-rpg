import { describe, expect, it } from 'vitest'
import type { SetRecord } from '../db/types'
import { compareLoad, nextCompare } from './compare'
import { ghostDelta, ghostFor } from './ghost'
import { bestWeight, goalMarks, goalState } from './goals'
import { allMastery, bestSet, canPrestige, masteryLevel, masteryOf, masteryTier, rankIndex, rankUps } from './mastery'

const DAY = 86400000
let id = 0
const set = (o: Partial<SetRecord>): SetRecord => ({
  id: ++id, workoutId: 1, exerciseId: 'bench', loggedAt: 0, warmup: false, weightKg: 60, reps: 8, ...o,
})

describe('Ziele', () => {
  it('Etappen: gerundet, aufsteigend, letzte = Ziel', () => {
    const m = goalMarks({ startKg: 60, targetKg: 100 })
    expect(m).toEqual([70, 80, 90, 100])
    expect(goalMarks({ startKg: 0, targetKg: 10 }).at(-1)).toBe(10)
  })
  it('kleine Abstände ergeben keine doppelten Etappen', () => {
    const m = goalMarks({ startKg: 97.5, targetKg: 100 })
    expect(new Set(m).size).toBe(m.length)
    expect(m.at(-1)).toBe(100)
  })
  it('Bestgewicht ignoriert Aufwärmsätze und andere Übungen', () => {
    const sets = [set({ weightKg: 90, warmup: true }), set({ weightKg: 70 }), set({ exerciseId: 'squat', weightKg: 150 })]
    expect(bestWeight(sets, 'bench')).toBe(70)
  })
  it('Bestgewicht vor einem Zeitpunkt', () => {
    const sets = [set({ weightKg: 70, loggedAt: 5 }), set({ weightKg: 80, loggedAt: 20 })]
    expect(bestWeight(sets, 'bench', 10)).toBe(70)
  })
  it('Zustand: erreichte Etappen und nächste', () => {
    const g = { startKg: 60, targetKg: 100 }
    expect(goalState(g, 60).reached).toBe(0)
    const s = goalState(g, 82.5)
    expect(s.reached).toBe(2)
    expect(s.next).toBe(90)
    expect(goalState(g, 100).done).toBe(true)
  })
})

describe('Meisterschaft', () => {
  it('Stufen wachsen quadratisch, mit Obergrenze', () => {
    expect(masteryLevel(0)).toBe(0)
    expect(masteryLevel(1)).toBe(1)
    expect(masteryLevel(25)).toBe(5)
    expect(masteryLevel(1e9)).toBe(50)
  })
  it('Aufwärmsätze zählen nicht, Rekorde geben Extrapunkte', () => {
    const sets = [set({ warmup: true }), set({}), set({ prs: ['weight'] })]
    expect(masteryOf('bench', sets).points).toBe(1 + 6)
  })
  it('Rangnamen', () => {
    expect(masteryTier(3)).toBe('')
    expect(masteryTier(4)).toBe('Bronze')
    expect(masteryTier(8)).toBe('Silver')
  })
  it('sortiert nach Punkten', () => {
    const sets = [set({}), set({ exerciseId: 'squat' }), set({ exerciseId: 'squat' })]
    expect(allMastery(sets)[0].exerciseId).toBe('squat')
  })
})

describe('Vergleiche', () => {
  it('wählt den größten passenden', () => {
    expect(compareLoad(2)).toBeNull()
    expect(compareLoad(30000)?.text).toBe('Das ist so viel wie 2 Linienbusse.')
    expect(compareLoad(5000)?.text).toBe('Das ist so viel wie ein Elefant.')
  })
  it('nächster Vergleich', () => {
    expect(nextCompare(4900)?.missingKg).toBe(100)
    expect(nextCompare(1e12)).toBeNull()
  })
})

describe('Geist-Rennen', () => {
  const now = 100 * DAY
  it('bevorzugt einen Satz von vor mindestens drei Wochen', () => {
    const h = [set({ workoutId: 1, loggedAt: now - 30 * DAY, weightKg: 70 }), set({ workoutId: 2, loggedAt: now - 3 * DAY, weightKg: 80 })]
    const g = ghostFor(h, 'bench', 9, now)!
    expect(g.label).toBe('Vormonat')
    expect(g.set.weightKg).toBe(70)
  })
  it('sonst das letzte Mal; das laufende Workout zählt nicht', () => {
    const h = [set({ workoutId: 2, loggedAt: now - 3 * DAY, weightKg: 80 }), set({ workoutId: 9, loggedAt: now, weightKg: 100 })]
    const g = ghostFor(h, 'bench', 9, now)!
    expect(g.label).toBe('Letztes Mal')
    expect(g.set.weightKg).toBe(80)
  })
  it('kein Verlauf = kein Geist', () => {
    expect(ghostFor([], 'bench', 1, now)).toBeNull()
  })
  it('Abstand in Prozent', () => {
    const g = ghostFor([set({ workoutId: 1, loggedAt: 0, weightKg: 100, reps: 5 })], 'bench', 2, now)!
    expect(ghostDelta(100, 5, g)).toBe(0)
    expect(ghostDelta(110, 5, g)).toBeGreaterThan(5)
    expect(ghostDelta(90, 5, g)).toBeLessThan(0)
  })
  it('Eigengewicht: es zählen die Wiederholungen', () => {
    const g = ghostFor([set({ workoutId: 1, loggedAt: 0, weightKg: 0, reps: 10 })], 'pullup', 2, now)
    expect(g).toBeNull() // andere Übung
    const g2 = ghostFor([set({ workoutId: 1, exerciseId: 'pullup', loggedAt: 0, weightKg: 0, reps: 10 })], 'pullup', 2, now)!
    expect(ghostDelta(0, 12, g2)).toBe(20)
  })
})

describe('Übungskarten', () => {
  const set = (o: Partial<SetRecord>): SetRecord => ({ workoutId: 1, exerciseId: 'bankdruecken', loggedAt: 0, warmup: false, weightKg: 0, reps: 0, ...o })

  it('zählt den Rang von 0 (neu) bis 9 (Infinity)', () => {
    expect([0, 3, 4, 7, 23, 24, 30, 45, 50].map(rankIndex)).toEqual([0, 0, 1, 2, 5, 6, 7, 9, 9])
  })

  it('nimmt als Bestwert das schwerste Gewicht, dann die meisten Wiederholungen, ohne Aufwärmen', () => {
    const best = bestSet([set({ weightKg: 100, reps: 3 }), set({ weightKg: 100, reps: 5 }), set({ weightKg: 140, reps: 1, warmup: true }), set({ weightKg: 80, reps: 12 })])
    expect([best?.weightKg, best?.reps]).toEqual([100, 5])
    expect(bestSet([set({ distanceKm: 3 }), set({ distanceKm: 8 })])?.distanceKm).toBe(8)
    expect(bestSet([])).toBeNull()
  })

  it('feiert Aufstiege nur gegenüber dem letzten Ansehen', () => {
    const cards = [{ exerciseId: 'a', level: 11 }, { exerciseId: 'b', level: 6 }, { exerciseId: 'c', level: 2 }]
    expect(rankUps(null, cards)).toEqual({})
    expect(rankUps({ a: 1, b: 1 }, cards)).toEqual({ a: 1 })
    expect(rankUps({ a: 3 }, cards)).toEqual({ b: 0 })
  })
})

describe('Karten-Prestige', () => {
  const sets = Array.from({ length: 900 }, () => set({ exerciseId: 'a' }))

  it('ist erst ab Legend möglich und höchstens fünfmal', () => {
    expect(canPrestige(masteryOf('a', sets.slice(0, 899)))).toBe(false)
    expect(canPrestige(masteryOf('a', sets))).toBe(true)
    expect(canPrestige({ level: 50, stars: 5 })).toBe(false)
  })

  it('beginnt die Karte neu und zählt nur die Punkte seitdem', () => {
    const m = masteryOf('a', [...sets, set({ exerciseId: 'a' })], { a: [900] })
    expect([m.points, m.level, m.stars, m.sets]).toEqual([1, 1, 1, 901])
  })
})
