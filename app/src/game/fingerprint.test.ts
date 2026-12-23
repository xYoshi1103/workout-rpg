import { describe, expect, it } from 'vitest'
import type { SetRecord } from '../db/types'
import { bestByExercise, buildPrint, hash } from './fingerprint'

let id = 0
const set = (exerciseId: string, weightKg: number, reps: number, extra: Partial<SetRecord> = {}): SetRecord => ({
  id: ++id, workoutId: 1, exerciseId, loggedAt: 1000 + id, warmup: false, weightKg, reps, ...extra,
})
const group = (e: string) => (e === 'kniebeuge' ? 'Beine' : 'Brust')

describe('Trainings-Fingerabdruck', () => {
  const sets = [set('bankdruecken', 80, 8, { rir: 2 }), set('bankdruecken', 80, 6, { rir: 0, prs: ['weight'] }), set('kniebeuge', 100, 5)]
  const best = bestByExercise(sets)

  it('ein Bogen je Arbeitssatz, ein Ring je Übung, Aufwärmen zählt nicht', () => {
    const p = buildPrint(1, [...sets, set('bankdruecken', 40, 10, { warmup: true })], best, group)
    expect(p.segments).toHaveLength(3)
    expect(p.rings).toBe(2)
    expect(p.segments.map((s) => s.ring)).toEqual([0, 0, 1])
  })

  it('ist bei gleichen Daten identisch und für andere Workouts verschieden', () => {
    expect(buildPrint(1, sets, best, group)).toEqual(buildPrint(1, sets, best, group))
    expect(buildPrint(2, sets, best, group).rotation).not.toBe(buildPrint(1, sets, best, group).rotation)
  })

  it('Bögen eines Rings ergeben höchstens einen Kreis, ohne Überlappung', () => {
    const p = buildPrint(7, [set('rudern', 60, 10), set('rudern', 60, 10), set('rudern', 60, 5), set('rudern', 60, 1)], { rudern: 80 }, group)
    const total = p.segments.reduce((a, s) => a + s.sweep + 7, 0)
    expect(total).toBeCloseTo(360, 5)
    expect(p.segments.every((s) => s.sweep > 0)).toBe(true)
  })

  it('Dicke steigt mit der Leistung, Leuchten mit der Anstrengung, Rekord ist markiert', () => {
    const p = buildPrint(1, [set('bankdruecken', 50, 8, { rir: 4 }), set('bankdruecken', 80, 8, { rir: 0, prs: ['weight'] })], { bankdruecken: 80 * (1 + 8 / 30) }, group)
    const [light, hard] = p.segments
    expect(hard.width).toBeGreaterThan(light.width)
    expect(hard.effort).toBeGreaterThan(light.effort)
    expect([light.pr, hard.pr]).toEqual([false, true])
    expect(hard.width).toBeLessThanOrEqual(1)
  })

  it('Läufe werden zu einem Bogen nach Distanz', () => {
    const p = buildPrint(3, [set('lauf', 0, 0, { distanceKm: 5, durationSec: 1500 })], {}, () => 'Ausdauer')
    expect(p.segments).toHaveLength(1)
    expect(p.segments[0].sweep).toBeGreaterThan(150)
  })

  it('leeres Workout: kein Muster', () => {
    expect(buildPrint(1, [], {}, group)).toMatchObject({ rings: 0, segments: [] })
  })

  it('hash ist stabil', () => {
    expect(hash(5)).toBe(hash(5))
    expect(hash(5)).not.toBe(hash(6))
  })
})
