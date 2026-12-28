import { describe, expect, it } from 'vitest'
import { fedDays, sharesPerDay, goldPerDay, hireCost, KUMPEL, median, nextUpgrade } from './kumpel'

const DAY = 86400000

describe('Kumpel', () => {
  it('bringen voll ausgebaut höchstens den festen Anteil einer Ausbeute je Tag', () => {
    const full = Array(KUMPEL.max).fill(KUMPEL.maxLevel)
    expect(goldPerDay(full, 9, 1000)).toBeCloseTo(270)
    expect(goldPerDay([], 9, 1000)).toBe(0)
    // Auch bei vier Trainings die Woche bleiben sie deutlich darunter
    expect(goldPerDay(full, 9, 1000) * 7).toBeLessThan(4 * 1000 * 0.5)
  })

  it('werden mit Anzahl, Stufe und Tiefe besser', () => {
    expect(goldPerDay([0, 0], 0, 1000)).toBeGreaterThan(goldPerDay([0], 0, 1000))
    expect(goldPerDay([1], 0, 1000)).toBeGreaterThan(goldPerDay([0], 0, 1000))
    const six = Array(6).fill(0)
    expect(goldPerDay(six, 3, 1000)).toBeGreaterThan(goldPerDay(six, 0, 1000))
  })

  it('teilen den Tagesertrag nach Stärke auf', () => {
    const shares = sharesPerDay([2, 0, 0], 0, 1000)
    expect(shares[0]).toBeGreaterThan(shares[1])
    expect(shares.reduce((a, b) => a + b, 0)).toBeCloseTo(goldPerDay([2, 0, 0], 0, 1000))
  })

  it('kosten immer mehr, und aufgelevelt wird der schwächste', () => {
    expect(hireCost(0, 1000)).toBe(250)
    expect(hireCost(5, 1000)!).toBeGreaterThan(hireCost(4, 1000)!)
    expect(hireCost(KUMPEL.max, 1000)).toBeNull()
    expect(nextUpgrade([2, 0, 0], 1000)).toEqual({ index: 1, cost: 200 })
    expect(nextUpgrade([5, 5], 1000)).toBeNull()
  })

  it('arbeiten nur mit Proviant, doppelter Vorrat zählt einmal', () => {
    expect(fedDays([], 0, 10 * DAY)).toBe(0)
    expect(fedDays([0], 0, 10 * DAY)).toBe(3)
    expect(fedDays([0, DAY], 0, 10 * DAY)).toBe(4)
    expect(fedDays([0, 6 * DAY], 2 * DAY, 7 * DAY)).toBe(2)
  })

  it('nimmt den mittleren Wert', () => {
    expect([median([]), median([5]), median([9, 1, 5]), median([1, 3])]).toEqual([0, 5, 5, 2])
  })
})
