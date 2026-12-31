import { describe, expect, it } from 'vitest'
import { LIMITS } from '../config/balance'
import type { SetRecord } from '../db/types'
import { dayNumber, weekdayOf } from '../lib/date'
import { detectPRs, prRarity } from './pr'
import { sessionBudget, workoutCounts } from './worth'

const DAY = 86400000
const set = (p: Partial<SetRecord>): SetRecord => ({
  workoutId: 1, exerciseId: 'x', loggedAt: 100 * DAY, warmup: false, weightKg: 100, reps: 5, ...p,
})

describe('Wochenbudget', () => {
  const week = (days: number, sessions: number) => {
    let used = 0
    let sum = 0
    for (let i = 0; i < sessions; i++) {
      const b = sessionBudget(days, used)
      used += b.share
      sum += b.factor
    }
    return sum
  }
  it('jede Planwoche ist gleich viel wert', () => {
    for (let d = 1; d <= 7; d++) expect(week(d, d)).toBeCloseTo(4)
  })
  it('Zusatzeinheiten zählen nur anteilig', () => {
    expect(week(3, 4) - week(3, 3)).toBeCloseTo((4 / 3) * LIMITS.overLimitFactor)
  })
  it('Umstellen auf 1 Tag und zurück bringt keinen Vorteil', () => {
    const a = sessionBudget(1, 0)
    const b = sessionBudget(4, a.share)
    expect(a.factor + b.factor).toBeLessThanOrEqual(4 + LIMITS.overLimitFactor)
  })
})

describe('Mindestens ein echtes Training', () => {
  it('Mini-Workouts zählen nicht', () => {
    expect(workoutCounts([set({}), set({})])).toBe(false)
    expect(workoutCounts([set({}), set({}), set({})])).toBe(true)
    expect(workoutCounts([set({ distanceKm: 3, durationSec: 1200 })])).toBe(true)
  })
})

describe('Rekorde', () => {
  const old = [set({ workoutId: 9, weightKg: 100, reps: 5 })]
  const types = (p: Partial<SetRecord>, prev = old) => detectPRs(prev, set(p)).map((x) => x.type)
  it('erstes Workout setzt nur Vergleichswerte', () => {
    expect(types({ weightKg: 200 }, [])).toEqual([])
    expect(types({ weightKg: 200 }, [set({})])).toEqual([])
  })
  it('erkennt Gewicht, 1RM und Wiederholungen', () => {
    expect(types({ weightKg: 102.5, reps: 1 })).toEqual(['weight'])
    expect(types({ weightKg: 102.5, reps: 5 })).toEqual(['weight', 'oneRm'])
    expect(types({ reps: 6 })).toEqual(['oneRm', 'reps'])
    expect(types({ reps: 5 })).toEqual([])
  })
  it('kein Rekord mit Spielgewicht, beim Aufwärmen oder als 1RM bei Körpergewicht', () => {
    expect(types({ weightKg: 20, reps: 40 })).toEqual([])
    expect(types({ weightKg: 150, warmup: true })).toEqual([])
    expect(detectPRs(old, set({ reps: 6 }), false).map((x) => x.type)).toEqual(['reps'])
  })
  it('Läufe: Distanz und Pace', () => {
    const run = (km: number, min: number, workoutId = 1) => set({ workoutId, weightKg: 0, reps: 0, distanceKm: km, durationSec: min * 60 })
    expect(types(run(6, 40) as SetRecord, [run(5, 30, 9)])).toEqual(['distance'])
    expect(types(run(5, 28) as SetRecord, [run(5, 30, 9)])).toEqual(['pace'])
    expect(types(run(1, 4) as SetRecord, [run(5, 30, 9)])).toEqual([])
  })
  it('Seltenheit nach Verbesserung', () => {
    expect(prRarity({ type: 'weight', value: 101, previous: 100 })).toBe('Selten')
    expect(prRarity({ type: 'weight', value: 102.5, previous: 100 })).toBe('Episch')
    expect(prRarity({ type: 'weight', value: 110, previous: 100 })).toBe('Legendär')
  })
})

describe('Datum', () => {
  it('Datumsrechnung: Montag = 0', () => {
    expect(weekdayOf(dayNumber(new Date(2024, 0, 1)))).toBe(0)
  })
})
