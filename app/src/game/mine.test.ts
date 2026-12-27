import { describe, expect, it } from 'vitest'
import { MINE, ORES, SMELT, TREASURES, TREASURE_ODDS, UPGRADES, BLOCK, MINE_ZONES } from '../config/mine'
import type { SetRecord } from '../db/types'
import { START_LEVELS, bagCount, bagValue, convertLevels, haulOf, jumpMult, materialIndex, maxLevels, mineFactor, heatShare, nextDepth, nextJump, priceMult, restBag, restDays, rollTreasure, saleLines, seeded, starsOf, treasureBonus, unlockedCount, upgradeCost, upgradeMult, blockReward, blockStage, hitBlock, withoutBlock, isWarden, wardenFalls, zoneOf } from './mine'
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
    const a = haulOf(plan, many(3), 1, 3).bySet
    const b = haulOf(plan, many(8), 1, 3).bySet
    for (const id of [1, 2, 3]) expect(b.get(id)).toEqual(a.get(id))
  })
  it('Aufwärmen und Mehrtraining bringen nichts', () => {
    expect(haulOf(plan, [set(1, { warmup: true })], 1, 0).ores).toEqual({})
    expect(haulOf({ share: 0.25, xpFactor: 0.25 }, many(5), 1, 0).ores).toEqual({})
    expect(mineFactor({ share: 0.5, xpFactor: 2 })).toBe(2)
  })
  it('über dem Satz-Limit kommt nichts mehr dazu', () => {
    expect(haulOf(plan, many(40), 1, 0).ores).toEqual(haulOf(plan, many(MINE.maxSets), 1, 0).ores)
  })
  it('Rekord öffnet eine Goldader, höchstens eine je Übung und zwei je Workout', () => {
    const pr = (id: number, exerciseId: string) => set(id, { exerciseId, prs: ['weight'] })
    const h = haulOf(plan, [pr(1, 'a'), pr(2, 'a'), pr(3, 'b'), pr(4, 'c')], 1, 0).bySet
    expect([1, 2, 3, 4].map((id) => h.get(id)!.vein)).toEqual([true, false, true, false])
    expect(bagCount(h.get(1)!.ores)).toBeGreaterThanOrEqual(80)
  })
  it('Laufen zählt je Kilometer, lange Läufe flacher', () => {
    const run = (km: number) => bagCount(haulOf(plan, [set(1, { distanceKm: km, durationSec: km * 360 })], 1, 0).ores)
    expect(run(5)).toBeGreaterThan(run(1) * 3)
    expect(run(80)).toBeGreaterThan(run(20))
    expect(run(80)).toBeLessThan(run(20) * 4)
  })
  it('eine Planwoche ist bei 2 und 6 Trainingstagen gleich viel wert', () => {
    const week = (days: number) => days * mineFactor({ share: 1 / days, xpFactor: 4 / days })
    expect(week(2)).toBeCloseTo(week(6))
  })
  it('nur Erze bis zur aktuellen Schicht', () => {
    const ids = Object.keys(haulOf(plan, many(24), 1, 5).ores)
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
    expect(priceMult(1, 0, 0)).toBe(1)
    expect(priceMult(1, 2, 0.1)).toBeCloseTo(1.1 * 1.1)
  })
  it('Kosten steigen immer, Paketkauf kostet so viel wie Einzelkäufe', () => {
    for (let l = 0; l < 200; l++) expect(upgradeCost('pick', l + 1)).toBeGreaterThan(upgradeCost('pick', l))
    expect(upgradeCost('ofen', 3, 2)).toBe(upgradeCost('ofen', 3) + upgradeCost('ofen', 4))
    const n = maxLevels('pick', 4, 1e6)
    expect(upgradeCost('pick', 4, n)).toBeLessThanOrEqual(1e6)
    expect(upgradeCost('pick', 4, n + 1)).toBeGreaterThan(1e6)
    expect(maxLevels('pick', 4, 0)).toBe(0)
  })
  it('Sprünge bei 10, 25, 50, 100 und danach alle 100 Stufen', () => {
    expect([9, 10, 25, 50, 100, 199, 200, 300].map(jumpMult)).toEqual([1, 2, 4, 12, 36, 36, 108, 324])
    expect(nextJump(0)).toEqual({ from: 0, at: 10, mult: 2 })
    expect(nextJump(25)).toEqual({ from: 25, at: 50, mult: 3 })
    expect(nextJump(250)).toEqual({ from: 200, at: 300, mult: 3 })
    expect([0, 10, 25, 50, 100, 900].map(materialIndex)).toEqual([0, 1, 2, 3, 4, 5])
  })
  it('Ausbauten erscheinen nacheinander', () => {
    expect(unlockedCount(START_LEVELS)).toBe(2)
    expect(unlockedCount({ pick: 50, cart: 5 })).toBe(3)
    expect(unlockedCount(Object.fromEntries(UPGRADES.map((u) => [u.id, 9])))).toBe(UPGRADES.length)
  })
  it('alte Stufen wirken nach der Umrechnung mindestens so stark', () => {
    for (let l = 0; l < 40; l++) {
      const n = convertLevels(l, l)
      expect(upgradeMult(n.pick)).toBeGreaterThanOrEqual(1.2 ** l)
      expect(upgradeMult(n.cart)).toBeGreaterThanOrEqual(1.15 ** l)
    }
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

describe('Schmelzen', () => {
  it('ohne Ofen bleibt alles Erz, auch die Kohle wird verkauft', () => {
    const l = saleLines({ kohle: 10, eisen: 80 }, 1)
    expect(l.every((x) => !x.smelted && !x.heated && !x.burnt)).toBe(true)
    expect(heatShare(l)).toBeNull()
  })
  it('ein Stück Kohle heizt acht Erze, der Rest wird verkauft', () => {
    const [kohle, eisen] = saleLines({ kohle: 12, eisen: 80 }, 1, true)
    expect(eisen).toMatchObject({ smelted: true, heated: 80, value: Math.round(80 * eisen.ore.price * (1 + SMELT.bonus)) })
    expect(kohle).toMatchObject({ burnt: 10, value: 2 * kohle.ore.price })
  })
  it('knappe Kohle geht an das wertvollste Erz, ohne Kohle geht nichts verloren', () => {
    const l = saleLines({ kohle: 1, kupfer: 100, gold: 20 }, 1, true)
    expect(l.map((x) => x.heated)).toEqual([0, 0, 8])
    expect(heatShare(l)).toBeCloseTo(8 / 120)
    expect(bagValue({ gold: 20 }, 1, true)).toBe(bagValue({ gold: 20 }, 1))
  })
  it('Heizen lohnt sich immer', () => {
    for (const o of ORES.slice(1)) expect(bagValue({ kohle: 5, [o.id]: 40 }, 3, true)).toBeGreaterThan(bagValue({ kohle: 5, [o.id]: 40 }, 3))
  })
  it('tief unten findet nur ein Ofenbesitzer Kohle, etwa so viel wie er braucht', () => {
    expect(haulOf(plan, many(24), 1, 8).ores.kohle).toBeUndefined()
    let coal = 0, ore = 0
    for (let i = 0; i < 300; i++) {
      const b = haulOf(plan, [set(i + 1)], 5, 8, true).ores
      coal += b.kohle ?? 0
      ore += bagCount(b) - (b.kohle ?? 0)
    }
    expect((coal * SMELT.oresPerCoal) / ore).toBeGreaterThan(0.7)
    expect((coal * SMELT.oresPerCoal) / ore).toBeLessThan(1.3)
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
  it('Chancen ergeben zusammen 100 %, bessere Kisten haben bessere Chancen', () => {
    for (const o of Object.values(TREASURE_ODDS)) expect(Object.values(o).reduce((a, x) => a + x, 0)).toBeCloseTo(1)
    for (const k of ['legendaer', 'mythisch'] as const) {
      expect(TREASURE_ODDS.silver[k]).toBeGreaterThan(TREASURE_ODDS.wood[k])
      expect(TREASURE_ODDS.gold[k]).toBeGreaterThan(TREASURE_ODDS.silver[k])
    }
  })
  it('ein legendärer Schatz bringt immer volle 12 %, kleine Funde zählen zusammen', () => {
    expect(treasureBonus([])).toBe(0)
    expect(treasureBonus(['sattel', 'dreizack', 'gibtsnicht'])).toBeCloseTo(0.07)
    // Der zweite gleiche bringt einen Stern und ein Viertel mehr, ab fünf Sternen bleibt es gleich
    expect(treasureBonus(['sattel', 'sattel'])).toBeCloseTo(0.02 + 0.025)
    expect([1, 2, 6, 7, 40].map(starsOf)).toEqual([0, 1, 5, 5, 5])
    expect(treasureBonus(['elytra', 'elytra'])).toBeCloseTo(1.12 * 1.15 - 1)
    const many = Array.from({ length: 50 }, () => 'dreizack')
    expect((1 + treasureBonus([...many, 'elytra'])) / (1 + treasureBonus(many))).toBeCloseTo(1.12)
  })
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
  it('1 Mio. nach etwa 3 Wochen', () => {
    expect(r[7].earned).toBeLessThan(1e6)
    expect(r[15].earned).toBeGreaterThan(1e6)
  })
  it('1 Mrd. nach etwa eineinhalb Monaten, 1 Trillion nach etwa 4 Monaten', () => {
    expect(r[19].earned).toBeLessThan(1e9)
    expect(r[39].earned).toBeGreaterThan(1e9)
    expect(r[55].earned).toBeLessThan(1e18)
    expect(r[89].earned).toBeGreaterThan(1e18)
  })
  it('anfangs jede Woche Neues, nach anderthalb Jahren ist noch etwas übrig', () => {
    expect(r[7].open).toBeGreaterThanOrEqual(3)
    expect(r[59].open).toBeGreaterThanOrEqual(6)
    expect(r[311].open).toBeLessThan(UPGRADES.length)
    expect(r[415].earned).toBeLessThan(1e60)
  })
  it('fast jedes Workout reicht für einen Ausbau, nie für eine Flut', () => {
    expect(r.filter((x) => x.bought === 0).length).toBeLessThan(r.length * 0.08)
    expect(Math.max(...r.map((x) => x.bought))).toBeLessThan(30)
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
  it('jeder zehnte Block ist ein Wächter', () => {
    expect(isWarden(8)).toBe(false)
    expect(isWarden(9)).toBe(true)
    expect(wardenFalls(8, 1)).toBe(false)
    expect(wardenFalls(9, 1)).toBe(true)
    expect(wardenFalls(7, 4)).toBe(true)
    expect(wardenFalls(10, 0)).toBe(false)
  })
  it('ausgeschrieben bis 13 Stellen', () => {
    expect(fullMoney(1234567890)).toBe('1.234.567.890')
    expect(fullMoney(5e14)).toContain('Bio.')
  })
})

describe('Riesenblock', () => {
  it('bricht nach genug Schlägen und behält den Rest', () => {
    expect(hitBlock(0, 16)).toEqual({ broken: 0, hits: 16 })
    expect(hitBlock(16, 16)).toEqual({ broken: 1, hits: 32 - BLOCK.hits })
    expect(hitBlock(0, BLOCK.hits * 2)).toEqual({ broken: 2, hits: 0 })
  })
  it('gibt Erz der aktuellen Schicht, ohne Plan nichts', () => {
    expect(blockReward(1, 1, 1, 3)).toEqual({ [ORES[3].id]: MINE.orePerSet * BLOCK.hits * BLOCK.share })
    expect(blockReward(1, 0, 1, 3)).toEqual({})
    expect(blockReward(0, 1, 1, 3)).toEqual({})
  })
  it('zeigt vier Zustände', () => {
    expect([0, 6, 12, 18, BLOCK.hits - 1].map(blockStage)).toEqual([0, 1, 2, 3, 3])
  })
  it('lässt die Zugabe bei Ruhetagen weg', () => {
    expect(withoutBlock({ kohle: 100, kupfer: 5 }, { kohle: 40, kupfer: 5 })).toEqual({ kohle: 60 })
  })
})

describe('Cardio ohne Grenze', () => {
  const plan = { share: 0.25, xpFactor: 1 }
  const bike = (min: number, id = 1) => ({ id, loggedAt: id, exerciseId: 'fahrrad', warmup: false, durationSec: min * 60 })
  const hits = (min: number) => haulOf(plan, [bike(min)], 1, 0).hits
  it('bringt immer mehr, aber immer flacher', () => {
    expect([30, 60, 120, 180].map(hits)).toEqual([15, 26, 38, 45])
    expect(hits(360)).toBeGreaterThan(hits(180))
  })
  it('Aufteilen bringt nichts', () => {
    expect(haulOf(plan, [bike(60, 1), bike(60, 2)], 1, 0).hits).toBe(hits(120))
  })
  it('gibt über dem Wochenplan ein Viertel', () => {
    const over = haulOf({ share: 0.25, xpFactor: 0.25 }, [bike(40)], 1, 0)
    expect(bagCount(over.ores)).toBeGreaterThan(0)
    expect(bagCount(over.ores)).toBeLessThan(bagCount(haulOf(plan, [bike(40)], 1, 0).ores) / 2)
  })
})

describe('Tiefen der Mine', () => {
  it('wechselt alle vier Erze und hat für jede Schicht einen Hintergrund', () => {
    expect([0, 3, 4, 8, 12, 16, 19].map(zoneOf)).toEqual([0, 0, 1, 2, 3, 4, 4])
    expect(zoneOf(ORES.length - 1)).toBe(MINE_ZONES.length - 1)
  })
})
