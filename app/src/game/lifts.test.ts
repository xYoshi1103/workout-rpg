import { describe, expect, it } from 'vitest'
import type { SetRecord } from '../db/types'
import { dayNumber } from '../lib/date'
import { centerCrop, nextPose } from '../lib/photo'
import { whenText } from '../lib/when'
import { nextRecord, setWords } from '../lib/liftText'
import { axis, lifts } from './lifts'

const set = (workoutId: number, p: Partial<SetRecord> = {}): SetRecord => ({
  workoutId, exerciseId: 'bankdruecken', loggedAt: workoutId * 1000, warmup: false, weightKg: 60, reps: 8, ...p,
})

describe('Entwicklung je Übung', () => {
  it('bester Wert je Einheit, ohne Aufwärmen, Gewinn nie negativ', () => {
    const [bench, dips] = lifts([
      set(1), set(1, { weightKg: 65 }), set(1, { weightKg: 200, warmup: true }), set(2, { weightKg: 70 }), set(3, { weightKg: 67.5 }),
      set(2, { exerciseId: 'dips', weightKg: 0, reps: 12 }), set(3, { exerciseId: 'dips', weightKg: 0, reps: 10 }),
    ])
    expect(bench).toMatchObject({ id: 'bankdruecken', unit: 'kg', points: [65, 70, 67.5], now: 67.5, gain: 2.5 })
    expect(dips).toMatchObject({ unit: 'reps', gain: 0 })
  })
  it('zählt erst ab dem Startdatum', () => {
    expect(lifts([set(1), set(5)], 3000)[0].points).toEqual([60])
    expect(lifts([], 0)).toEqual([])
  })
})

describe('Rekorde', () => {
  const units = { weightUnit: 'kg', distanceUnit: 'km' } as const
  it('mehr Gewicht oder mehr Wiederholungen mit dem Bestgewicht, das erste Mal zählt nicht', () => {
    const [l] = lifts([set(1), set(2), set(3, { reps: 9 }), set(4, { weightKg: 55, reps: 12 }), set(5, { weightKg: 65, reps: 5 })])
    expect(l.days.map((d) => d.record)).toEqual([false, false, true, false, true])
    expect(l.best).toMatchObject({ workoutId: 5, value: 65 })
    expect(l.bestGain).toBe(5)
  })
  it('gleiche Strecke in weniger Zeit ist ein Rekord', () => {
    const run = (id: number, durationSec: number) => set(id, { exerciseId: 'lauf', weightKg: 0, reps: 0, distanceKm: 5, durationSec })
    expect(lifts([run(1, 1800), run(2, 1700), run(3, 1750)])[0].days.map((d) => d.record)).toEqual([false, true, false])
  })
  it('sagt, was für den nächsten Rekord reicht', () => {
    expect(nextRecord(lifts([set(1)])[0], units)).toBe('60 kg × 9')
    expect(nextRecord(lifts([set(1, { reps: 12 })])[0], units)).toBe('62,5 kg')
    expect(nextRecord(lifts([set(1, { exerciseId: 'klimmzuege', weightKg: 0 })])[0], units)).toBe('9 Wdh.')
    expect(setWords(set(1, { exerciseId: 'klimmzuege', weightKg: 10 }), units)).toBe('+10 kg × 8')
  })
  it('Achse mit runden Werten und Luft', () => {
    expect(axis([50, 65])).toEqual([40, 50, 60, 70])
    expect(axis([60])).toEqual([59, 60, 61])
    expect(axis([5, 5.5], false)[0]).toBeLessThan(5)
  })
})

describe('Kleine Helfer', () => {
  it('Tage in Worten', () => {
    const mo = dayNumber(new Date(2026, 5, 8))
    expect([0, -3, 1, 3].map((d) => whenText(mo + d, mo))).toEqual(['Heute', 'Heute', 'Morgen', 'Am Donnerstag'])
    expect(whenText(mo + 7, mo)).toBe('Am 15. Juni')
  })
  it('schlägt nur am Tag eines Fotos weitere Ansichten vor', () => {
    const now = new Date(2026, 5, 8, 18).getTime()
    expect(nextPose([], now)).toBeUndefined()
    expect(nextPose([{ pose: 'front', takenAt: now - 3 * 86400000 }], now)).toBeUndefined()
    expect(nextPose([{ pose: 'front', takenAt: now }], now)).toBe('side')
    expect(nextPose((['front', 'side', 'back', 'legs'] as const).map((pose) => ({ pose, takenAt: now })), now)).toBeUndefined()
  })
  it('Fotos werden mittig auf 3:4 geschnitten', () => {
    expect(centerCrop(4000, 3000)).toEqual({ x: 875, y: 0, w: 2250, h: 3000 })
    expect(centerCrop(1080, 1920)).toEqual({ x: 0, y: 240, w: 1080, h: 1440 })
    expect(centerCrop(1080, 1920, 2)).toEqual({ x: 270, y: 600, w: 540, h: 720 })
  })
})
