import { describe, expect, it } from 'vitest'
import { MINE, ORES, TREASURES } from '../config/mine'
import type { SetRecord } from '../db/types'
import { bagCount, bagValue, haulOf, mineFactor, nextDepth, priceMult, restBag, restDays, rollTreasure, saleLines, seeded, trackCost, trackName } from './mine'
import { simulateMine } from './mineSim'
import { formatMoney, fullMoney } from './money'

const plan = { share: 0.25, xpFactor: 1 }
const set = (id: number, x: Partial<SetRecord> = {}): SetRecord =>
  ({ id, workoutId: 1, exerciseId: 'a', loggedAt: 1000 * id, warmup: false, weightKg: 60, reps: 8, ...x })
const many = (n: number) => Array.from({ length: n }, (_, i) => set(i + 1))

describe('Ausbeute', () => {
  it('gleicher Satz, gleiches Ergebnis: Vorschau und Abrechnung stimmen überein', () => {
    expect(haulOf(plan, many(5), 3, 4).ores).toEqual(haulOf(plan, many(5), 3, 4).ores)
  })
  it('spätere Sätze ändern frühere nicht', () => {
    const a = haulOf(plan, many(3), 0, 3).bySet
    const b = haulOf(plan, many(8), 0, 3).bySet
    for (const id of [1, 2, 3]) expect(b.get(id)).toEqual(a.get(id))
  })
  it('Aufwärmen und Mehrtraining bringen nichts', () => {
    expect(haulOf(plan, [set(1, { warmup: true })], 0, 0).ores).toEqual({})
    expect(haulOf({ share: 0.25, xpFactor: 0.25 }, many(5), 0, 0).ores).toEqual({})
    expect(mineFactor({ share: 0.5, xpFactor: 2 })).toBe(2)
  })
  it('über dem Satz-Limit kommt nichts mehr dazu', () => {
    expect(haulOf(plan, many(40), 0, 0).ores).toEqual(haulOf(plan, many(MINE.maxSets), 0, 0).ores)
  })
  it('Rekord öffnet eine Goldader, höchstens eine je Übung und zwei je Workout', () => {
    const pr = (id: number, exerciseId: string) => set(id, { exerciseId, prs: ['weight'] })
    const h = haulOf(plan, [pr(1, 'a'), pr(2, 'a'), pr(3, 'b'), pr(4, 'c')], 0, 0).bySet
    expect([1, 2, 3, 4].map((id) => h.get(id)!.vein)).toEqual([true, false, true, false])
    expect(bagCount(h.get(1)!.ores)).toBeGreaterThanOrEqual(80)
  })
  it('Laufen zählt je Kilometer, mit Obergrenze', () => {
    const run = (km: number) => bagCount(haulOf(plan, [set(1, { distanceKm: km, durationSec: 1800 })], 0, 0).ores)
    expect(run(5)).toBeGreaterThan(run(1) * 3)
    expect(run(80)).toBeLessThanOrEqual(MINE.maxSets * MINE.orePerSet * 1.25)
  })
  it('eine Planwoche ist bei 2 und 6 Trainingstagen gleich viel wert', () => {
    const week = (days: number) => days * mineFactor({ share: 1 / days, xpFactor: 4 / days })
    expect(week(2)).toBeCloseTo(week(6))
  })
  it('nur Erze bis zur aktuellen Schicht', () => {
    const ids = Object.keys(haulOf(plan, many(24), 0, 5).ores)
    expect(ids.every((id) => ['gold', 'redstone', 'lapis'].includes(id))).toBe(true)
  })
})

describe('Verkauf und Ausbau', () => {
  it('Zeilen ergeben zusammen den Gesamtwert, das Beste zuletzt', () => {
    const bag = { diamant: 3, kohle: 100 }
    const l = saleLines(bag, 2)
    expect(l.map((x) => x.ore.id)).toEqual(['kohle', 'diamant'])
    expect(l.reduce((a, x) => a + x.value, 0)).toBe(bagValue(bag, 2))
  })
  it('Planwochen und Schätze erhöhen den Preis', () => {
    expect(priceMult(0, 0, 0)).toBe(1)
    expect(priceMult(0, 2, 0.1)).toBeCloseTo(1.1 * 1.1)
  })
  it('Kosten steigen immer, Namen gehen endlos weiter', () => {
    for (let l = 0; l < 60; l++) expect(trackCost('pick', l + 1)).toBeGreaterThan(trackCost('pick', l))
    expect(trackName('pick', 0)).toBe('Holz 1')
    expect(trackName('pick', 5)).toBe('Stein 1')
    expect(trackName('pick', 40)).toBe('Netherit 16')
  })
  it('neue Schicht braucht Geld und Level', () => {
    expect(nextDepth(0, 1e9, 1)).toMatchObject({ affordable: true, levelOk: false })
    expect(nextDepth(0, 0, 9)).toMatchObject({ affordable: false, levelOk: true })
    expect(nextDepth(ORES.length - 1, 1e99, 100).next).toBeNull()
  })
  it('Preise und Kosten der Schichten steigen', () => {
    for (let i = 1; i < ORES.length; i++) {
      expect(ORES[i].price).toBeGreaterThan(ORES[i - 1].price)
      expect(ORES[i].cost).toBeGreaterThan(ORES[i - 1].cost)
      expect(ORES[i].level).toBeGreaterThan(ORES[i - 1].level)
    }
  })
})

describe('Ruhetage', () => {
  it('nur abgeschlossene Tage ohne Training, höchstens drei', () => {
    expect(restDays(10, 13, new Set([11]))).toBe(1)
    expect(restDays(10, 11, new Set())).toBe(0)
    expect(restDays(10, 90, new Set())).toBe(MINE.maxRestDays)
  })
  it('bringen viel weniger als ein Workout', () => {
    expect(restBag({ kohle: 100 }, 3)).toEqual({ kohle: 18 })
    expect(restBag(undefined, 3)).toEqual({})
  })
})

describe('Schätze', () => {
  it('Goldkisten geben nie nur Seltenes, jede Seltenheit kommt vor', () => {
    const rnd = seeded(7)
    const got = Array.from({ length: 2000 }, () => rollTreasure('gold', rnd))
    expect(got.some((t) => t.rarity === 'selten')).toBe(false)
    const all = new Set(Array.from({ length: 6000 }, () => rollTreasure('wood', rnd).id))
    expect(all.size).toBe(TREASURES.length)
  })
})

describe('Meilensteine der Wirtschaft', () => {
  const r = simulateMine(420)
  it('erstes Training: ein paar Tausend', () => {
    expect(r[0].earned).toBeGreaterThan(1e3)
    expect(r[0].earned).toBeLessThan(1e4)
  })
  it('1 Mio. nach etwa 1 Monat', () => {
    expect(r[11].earned).toBeLessThan(1e6)
    expect(r[23].earned).toBeGreaterThan(1e6)
  })
  it('1 Mrd. nach etwa 4 Monaten', () => {
    expect(r[51].earned).toBeLessThan(1e9)
    expect(r[85].earned).toBeGreaterThan(1e9)
  })
  it('1 Bio. nach etwa einem Jahr, danach geht es weiter', () => {
    expect(r[155].earned).toBeLessThan(1e12)
    expect(r[219].earned).toBeGreaterThan(1e12)
    expect(r[415].earned).toBeGreaterThan(1e14)
  })
})

describe('Geld anzeigen', () => {
  it('deutsche Einheiten, nie aufgerundet', () => {
    expect(formatMoney(0)).toBe('0')
    expect(formatMoney(999999)).toBe('999.999')
    expect(formatMoney(1e6)).toBe('1,00 Mio.')
    expect(formatMoney(1999999)).toBe('1,99 Mio.')
    expect(formatMoney(12.4e9)).toBe('12,40 Mrd.')
    expect(formatMoney(1e12)).toBe('1,00 Bio.')
    expect(formatMoney(1e15)).toBe('1,00 Brd.')
    expect(formatMoney(1e18)).toBe('1,00 Trio.')
    expect(formatMoney(1e90)).toContain('10^90')
  })
  it('ausgeschrieben bis 13 Stellen', () => {
    expect(fullMoney(1234567890)).toBe('1.234.567.890')
    expect(fullMoney(5e14)).toContain('Bio.')
  })
})
