import { describe, expect, it } from 'vitest'
import type { BodyRecord } from '../db/types'
import { bodyNote, bodyPoints, parseNumber, trend, valueNear } from './body'

const rec = (day: number, weightKg?: number, waistCm?: number): BodyRecord => ({ day, weightKg, waistCm })

describe('Körperwerte', () => {
  it('sortiert nach Tag und lässt fehlende Werte weg', () => {
    const list = [rec(5, 80), rec(1, 81, 90), rec(3, undefined, 89)]
    expect(bodyPoints(list, 'weight')).toEqual([{ day: 1, value: 81 }, { day: 5, value: 80 }])
    expect(bodyPoints(list, 'waist')).toHaveLength(2)
  })
  it('der Trend glättet Schwankungen, folgt aber der Richtung', () => {
    const daily = Array.from({ length: 30 }, (_, d) => ({ day: d, value: 80 - d * 0.1 + (d % 2 ? 0.8 : -0.8) }))
    const line = trend(daily)
    const jump = (v: number[]) => Math.max(...v.slice(1).map((x, k) => Math.abs(x - v[k])))
    expect(jump(line)).toBeLessThan(0.3)
    expect(line[2] - line[27]).toBeGreaterThan(1.5)
    expect(trend([{ day: 1, value: 80 }])).toEqual([80])
    // Weit auseinander: jeder Wert bleibt für sich
    expect(trend([{ day: 0, value: 80 }, { day: 60, value: 78 }])[1]).toBeCloseTo(78)
  })
  it('findet den Wert in der Nähe eines Fotos', () => {
    const p = [{ day: 0, value: 80 }, { day: 60, value: 78 }]
    expect(valueNear(p, 4)).toBeCloseTo(80)
    expect(valueNear(p, 30)).toBeNull()
    expect(valueNear([], 1)).toBeNull()
  })
  it('erklärt nur, was die Waage nicht zeigt', () => {
    expect(bodyNote([rec(0, 80, 90), rec(30, 80.3, 87)]).kind).toBe('leaner')
    expect(bodyNote([rec(0, 80, 90), rec(30, 82, 90)]).kind).toBe('muscle')
    expect(bodyNote([rec(0, 80, 90), rec(30, 82, 93)]).kind).toBeNull()
    expect(bodyNote([rec(0, 80, 90), rec(30, 77, 88)]).kind).toBeNull()
    expect(bodyNote([rec(0, 80, 90), rec(10, 80, 87)]).kind).toBeNull()
    expect(bodyNote([rec(0, 80), rec(30, 80)]).kind).toBeNull()
    expect(bodyNote([]).kind).toBeNull()
  })
  it('liest Zahlen mit Komma und Punkt', () => {
    expect(parseNumber('74,8')).toBe(74.8)
    expect(parseNumber(' 74.8 ')).toBe(74.8)
    expect(parseNumber('')).toBeNull()
    expect(parseNumber('7a')).toBeNull()
  })
})
