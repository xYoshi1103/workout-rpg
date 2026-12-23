import { describe, expect, it } from 'vitest'
import { AUTOREG, REP_RANGES } from '../config/balance'
import { adjustNext, fitToTank, type AdjustInput } from './autoreg'

const base = { type: 'compound', goal: 'muscle', stepKg: 2.5, targetRir: 1 } as const // Bereich 6 bis 10
const after = (weightKg: number, reps: number, rir?: number, extra: Partial<AdjustInput> = {}) =>
  adjustNext({ ...base, set: { weightKg, reps, rir }, ...extra })

describe('Gewicht nach jedem Satz', () => {
  it('passt es, bleibt das Gewicht', () => {
    expect(after(80, 8, 1)).toEqual({ weightKg: 80, reps: 8, kind: 'same' })
  })
  it('viel zu leicht: mehr Gewicht', () => {
    expect(after(80, 10, 4)).toMatchObject({ kind: 'up' })
    expect(after(80, 10, 4)!.weightKg).toBeGreaterThan(80)
  })
  it('mitten im Bereich, aber sehr leicht: auch mehr Gewicht, gleiche Wiederholungen', () => {
    expect(after(80, 7, 4)).toEqual({ weightKg: 85, reps: 7, kind: 'up' })
    expect(after(80, 7, 2)).toEqual({ weightKg: 80, reps: 8, kind: 'same' })
  })
  it('zu schwer: weniger Gewicht', () => {
    expect(after(80, 4, 0)).toMatchObject({ kind: 'down', reps: 6 })
    expect(after(80, 6, 0)).toMatchObject({ kind: 'down', weightKg: 77.5 })
  })
  it('am Limit, aber im Bereich: gleiches Gewicht, weniger Wiederholungen', () => {
    expect(after(80, 9, 0)).toEqual({ weightKg: 80, reps: 8, kind: 'same' })
  })
  it('ohne Tank-Angabe nur bei zu wenigen Wiederholungen', () => {
    expect(after(80, 8)).toBeNull()
    expect(after(80, 3)).toMatchObject({ kind: 'down' })
  })
  it('Tank-Ziel der Woche zählt: gleicher Satz, anderes Ergebnis', () => {
    expect(after(80, 7, 1, { targetRir: 3 })).toMatchObject({ kind: 'same', reps: 6 })
    expect(after(80, 6, 1, { targetRir: 3 })).toMatchObject({ kind: 'down' })
    expect(after(80, 6, 1, { targetRir: 1 })).toMatchObject({ kind: 'same' })
  })
  it('Sprünge bleiben klein, Werte im Bereich', () => {
    for (const goal of ['muscle', 'endurance', 'maintain'] as const)
      for (const type of ['compound', 'isolation'] as const)
        for (const kg of [5, 20, 60, 140])
          for (let reps = 1; reps <= 25; reps++)
            for (let rir = 0; rir <= 4; rir++) {
              const a = after(kg, reps, rir, { goal, type })!
              const [low, high] = REP_RANGES[goal][type]
              expect(Math.abs(a.weightKg - kg)).toBeLessThanOrEqual(Math.max(2.5, kg * AUTOREG.maxShift) + 1e-9)
              expect(a.weightKg).toBeGreaterThan(0)
              expect(a.reps).toBeLessThanOrEqual(high)
              expect(a.reps).toBeGreaterThanOrEqual(a.weightKg === kg ? 1 : low)
              if (rir === 0) expect(a.kind === 'up' && reps <= high).toBe(false)
            }
  })
  it('Klimmzüge: Zusatzgewicht nie unter 0, sonst weniger Wiederholungen', () => {
    expect(after(0, 4, 0, { bodyKg: 70 })).toEqual({ weightKg: 0, reps: 3, kind: 'same' })
    expect(after(5, 3, 0, { bodyKg: 70 })).toMatchObject({ weightKg: 0, kind: 'down' })
  })
  it('Zeit- und Laufübungen bleiben unberührt', () => {
    expect(after(0, 30, 0, { timed: true, type: 'core' })).toBeNull()
    expect(after(0, 1, 0, { type: 'run' })).toBeNull()
  })
})

describe('Startgewicht in Aufbauwochen', () => {
  const next = { weightKg: 80, reps: 9 }
  it('knapp letztes Mal, Woche 1 will 3 im Tank: leichter starten', () => {
    const f = fitToTank(next, [{ weightKg: 80, reps: 8, rir: 0 }], { ...base, targetRir: 3 })
    expect(f.weightKg * (1 + f.reps / 30)).toBeLessThan(80 * 1.3)
    expect(f.reps).toBe(6)
  })
  it('genug Reserve: normaler Vorschlag bleibt, auch mehr Gewicht', () => {
    expect(fitToTank(next, [{ weightKg: 80, reps: 8, rir: 3 }], { ...base, targetRir: 3 })).toEqual(next)
    const more = { weightKg: 82.5, reps: 6 }
    expect(fitToTank(more, [{ weightKg: 80, reps: 10, rir: 2 }], { ...base, targetRir: 3 })).toEqual(more)
  })
  it('ohne Tank-Angabe bleibt der normale Vorschlag', () => {
    expect(fitToTank(next, [{ weightKg: 80, reps: 8 }], { ...base, targetRir: 3 })).toEqual(next)
  })
})
