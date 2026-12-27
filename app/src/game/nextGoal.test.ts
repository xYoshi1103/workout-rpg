import { describe, expect, it } from 'vitest'
import { MINE } from '../config/mine'
import type { SetRecord } from '../db/types'
import { haulOf } from './mine'
import { gained, meetsGoal, trail } from './nextGoal'

const set = (workoutId: number, weightKg: number, reps: number, x: Partial<SetRecord> = {}): SetRecord =>
  ({ id: workoutId * 10 + reps, workoutId, exerciseId: 'a', loggedAt: workoutId * 1000 + reps, warmup: false, weightKg, reps, ...x })

describe('Ziel fürs nächste Mal', () => {
  it('ist geschafft, wenn Gewicht und Wiederholungen reichen', () => {
    const goal = { weightKg: 62.5, reps: 8 }
    expect(meetsGoal({ weightKg: 62.5, reps: 8 }, goal)).toBe(true)
    expect(meetsGoal({ weightKg: 65, reps: 9 }, goal)).toBe(true)
    expect(meetsGoal({ weightKg: 62.5, reps: 7 }, goal)).toBe(false)
    expect(meetsGoal({ weightKg: 60, reps: 12 }, goal)).toBe(false)
  })
  it('der Weg zeigt den besten Satz je Einheit, ohne Aufwärmen und ohne heute', () => {
    const h = [set(1, 50, 8), set(2, 55, 8), set(3, 100, 9, { warmup: true }), set(3, 60, 8), set(3, 60, 10), set(4, 62.5, 8)]
    expect(trail(h, 4, 2).map((s) => [s.weightKg, s.reps])).toEqual([[55, 8], [60, 10]])
  })
  it('nennt den Zuwachs, aber keinen Rückschritt', () => {
    expect(gained({ weightKg: 62.5, reps: 6 }, { weightKg: 60, reps: 10 })).toEqual({ weightKg: 2.5 })
    expect(gained({ weightKg: 60, reps: 11 }, { weightKg: 60, reps: 10 })).toEqual({ reps: 1 })
    expect(gained({ weightKg: 57.5, reps: 12 }, { weightKg: 60, reps: 10 })).toBeNull()
    expect(gained({ weightKg: 60, reps: 10 }, undefined)).toBeNull()
  })
})

describe('Bonus-Erz fürs Ziel', () => {
  const plan = { share: 0.25, xpFactor: 1 }
  const count = (sets: SetRecord[], w = plan) => Object.values(haulOf(w, sets, 1000, 0).ores).reduce((a, b) => a + b, 0)
  const a = set(1, 60, 8), b = set(1, 60, 9)
  it('gibt es je Übung nur einmal', () => {
    const base = count([a])
    expect(count([{ ...a, goal: true }]) / base).toBeCloseTo(1 + MINE.goalBonus, 2)
    expect(count([{ ...a, goal: true }, { ...b, goal: true }])).toBe(count([{ ...a, goal: true }, b]))
  })
  it('Mehrtraining über den Plan bringt auch mit Ziel nichts', () => {
    expect(count([{ ...a, goal: true }], { share: 0.25, xpFactor: 0.1 })).toBe(0)
  })
})
