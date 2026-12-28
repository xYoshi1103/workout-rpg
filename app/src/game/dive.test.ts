import { describe, expect, it } from 'vitest'
import { chanceFor, crashPoint, DIVE, multAt } from './dive'

describe('Tiefenbohrung', () => {
  it('stürzt in 5 % der Fälle sofort ein', () => {
    expect(crashPoint(0)).toBe(1)
    expect(crashPoint(0.0499)).toBe(1)
    expect(crashPoint(0.05)).toBeGreaterThan(1)
    expect(crashPoint(0.999999)).toBe(DIVE.max)
  })

  it('erreicht einen Faktor so oft wie angezeigt', () => {
    const n = 100_000
    const points = Array.from({ length: n }, (_, i) => crashPoint((i + 0.5) / n))
    for (const m of [1.5, 2, 5, 10]) {
      expect(points.filter((p) => p >= m).length / n).toBeCloseTo(chanceFor(m), 2)
    }
  })

  it('steht im Anlauf auf 1 und wächst dann', () => {
    expect(multAt(0.5)).toBe(1)
    expect(multAt(DIVE.windup + Math.log(2) / DIVE.growth)).toBeCloseTo(2)
  })
})
