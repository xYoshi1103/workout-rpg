import { describe, expect, it } from 'vitest'
import { warmupPlan } from './warmup'

describe('Aufwärmplan', () => {
  it('schwere Arbeitssätze bekommen drei Stufen, aufsteigend und unter dem Arbeitsgewicht', () => {
    const p = warmupPlan(100, 2.5)
    expect(p).toEqual([{ weightKg: 50, reps: 8 }, { weightKg: 70, reps: 5 }, { weightKg: 85, reps: 3 }])
  })
  it('mittlere Gewichte bekommen zwei Stufen, rund auf die Schrittweite', () => {
    const p = warmupPlan(40, 2.5)
    expect(p).toHaveLength(2)
    expect(p.every((x) => x.weightKg % 2.5 === 0 && x.weightKg < 40)).toBe(true)
  })
  it('zu leicht oder ohne Schritt: kein Plan', () => {
    expect(warmupPlan(20, 2.5)).toEqual([])
    expect(warmupPlan(80, 0)).toEqual([])
  })
})
