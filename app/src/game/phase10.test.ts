import { describe, expect, it } from 'vitest'
import { deloadAdvice, deloadTarget, inDeload } from './deload'
import { recommendedRest } from './rest'
import { standardFor } from './standards'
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

describe('Pausenempfehlung', () => {
  const base = { baseSec: 150, warmup: false }
  it('Standard bleibt bei der Basis', () => {
    expect(recommendedRest({ ...base, reps: 8, rir: 2 }).sec).toBe(150)
  })
  it('schwere Sätze und Versagen brauchen länger, aber nie über das Maximum', () => {
    const heavy = recommendedRest({ ...base, reps: 5, rir: null }).sec
    const fail = recommendedRest({ ...base, reps: 5, rir: 0 }).sec
    expect(heavy).toBeGreaterThan(150)
    expect(fail).toBeGreaterThan(heavy)
    expect(recommendedRest({ baseSec: 400, reps: 3, rir: 0, warmup: false }).sec).toBe(300)
  })
  it('viele Wiederholungen: kürzer; Aufwärmen: höchstens 60 s', () => {
    expect(recommendedRest({ ...base, reps: 15, rir: 3 }).sec).toBeLessThan(150)
    expect(recommendedRest({ ...base, reps: 8, rir: null, warmup: true }).sec).toBe(60)
  })
  it('Haltezeiten werden nicht nach Wiederholungen beurteilt', () => {
    expect(recommendedRest({ baseSec: 60, reps: 30, rir: null, warmup: false, timed: true }).sec).toBe(60)
  })
})

describe('Kraftstandards', () => {
  it('stuft nach Verhältnis zum Körpergewicht ein', () => {
    expect(standardFor('bankdruecken', 50, 80)?.name).toBe('Einsteiger')
    expect(standardFor('bankdruecken', 70, 80)?.name).toBe('Anfänger') // 0,875 x Körpergewicht
    expect(standardFor('bankdruecken', 100, 80)?.name).toBe('Fortgeschritten') // 1,25 ist genau die Grenze
    expect(standardFor('bankdruecken', 100, 80)?.level).toBe(2)
    expect(standardFor('bankdruecken', 200, 80)?.name).toBe('Elite')
  })
  it('zeigt das Ziel für die nächste Stufe, bei Elite keines', () => {
    const s = standardFor('kniebeuge', 100, 80)!
    expect(s.nextKg).toBeCloseTo(120)
    expect(s.progress).toBeGreaterThan(0)
    expect(standardFor('kniebeuge', 300, 80)?.nextKg).toBeNull()
  })
  it('keine Übung mit Richtwert oder kein Körpergewicht: null', () => {
    expect(standardFor('bizepscurls', 50, 80)).toBeNull()
    expect(standardFor('bankdruecken', 50, 0)).toBeNull()
  })
})

describe('Leichte Woche', () => {
  const calm = { weeks: [{ weekStart: 0, workouts: 2, volumeKg: 1000, km: 0 }, { weekStart: 7, workouts: 2, volumeKg: 1000, km: 0 }], lifts: {}, today: 100 }
  it('viele Sätze bis ans Versagen lösen den Hinweis aus', () => {
    expect(deloadAdvice({ ...calm, effort: { rated: 12, failed: 7 } }).suggest).toBe(true)
    expect(deloadAdvice({ ...calm, effort: { rated: 12, failed: 2 } }).suggest).toBe(false)
    expect(deloadAdvice({ ...calm, effort: { rated: 4, failed: 4 } }).suggest).toBe(false) // zu wenig Angaben
  })
  it('mehrere stagnierende Übungen lösen den Hinweis aus, eine allein nicht', () => {
    expect(deloadAdvice({ ...calm, stalledLifts: 2 }).suggest).toBe(true)
    expect(deloadAdvice({ ...calm, stalledLifts: 1 }).suggest).toBe(false)
  })
  it('Ziel: 60 % des schwersten Satzes, gerundet; ohne Gewicht keines', () => {
    expect(deloadTarget([{ weightKg: 100, reps: 5 }, { weightKg: 90, reps: 8 }], 2.5, 0.6)).toEqual({ weightKg: 60, reps: 5 })
    expect(deloadTarget([{ weightKg: 0, reps: 10 }], 2.5, 0.6)).toBeNull()
    expect(deloadTarget([], 2.5, 0.6)).toBeNull()
  })
  it('inDeload prüft Tage inklusive der Grenzen', () => {
    const d = [{ from: 10, to: 16 }]
    expect([9, 10, 16, 17].map((x) => inDeload(d, x))).toEqual([false, true, true, false])
    expect(inDeload(undefined, 10)).toBe(false)
  })
})
