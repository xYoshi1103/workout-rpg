import { describe, expect, it } from 'vitest'
import type { SetRecord } from '../db/types'
import { dayNumber } from '../lib/date'
import { bandFor, isHardSet, statusOf, weeklyVolume } from './volume'

const T = new Date(2026, 5, 10, 12).getTime()
const set = (exerciseId: string, extra: Partial<SetRecord> = {}): SetRecord =>
  ({ workoutId: 1, exerciseId, loggedAt: T, warmup: false, weightKg: 50, reps: 8, ...extra })

describe('harte Sätze', () => {
  it('Aufwärmen, Läufe und sehr leichte Sätze zählen nicht', () => {
    expect(isHardSet(set('bankdruecken'))).toBe(true)
    expect(isHardSet(set('bankdruecken', { warmup: true }))).toBe(false)
    expect(isHardSet(set('lauf'))).toBe(false)
    expect(isHardSet(set('bankdruecken', { rir: 3 }))).toBe(true)
    expect(isHardSet(set('bankdruecken', { rir: 4 }))).toBe(false)
  })
})

describe('Bereich und Status', () => {
  it('Bereich je Ziel', () => {
    expect(bandFor('Brust', 'muscle')).toEqual([10, 20])
    expect(bandFor('Brust', 'maintain')).toEqual([5, 10])
  })
  it('zu wenig, im Bereich, viel', () => {
    expect(statusOf(4, [10, 20])).toBe('low')
    expect(statusOf(10, [10, 20])).toBe('ok')
    expect(statusOf(20, [10, 20])).toBe('ok')
    expect(statusOf(21, [10, 20])).toBe('high')
  })
})

describe('weeklyVolume', () => {
  const day = dayNumber(T)
  it('zählt je Gruppe und nur im Zeitraum', () => {
    const sets = [
      set('bankdruecken'), set('bankdruecken'), set('fliegende'),
      set('kniebeuge'),
      set('rudern', { loggedAt: T - 20 * 86400000 }), // außerhalb
      set('bizepscurls', { warmup: true }),
    ]
    const v = Object.fromEntries(weeklyVolume(sets, day - 1, day + 1, 'muscle').map((g) => [g.id, g.sets]))
    expect(v).toMatchObject({ Brust: 3, Beine: 1, Rücken: 0, Arme: 0 })
  })
})
