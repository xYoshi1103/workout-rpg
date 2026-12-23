import { describe, expect, it } from 'vitest'
import { CARDS } from '../config/draft'
import { drawOffer } from './draft'

const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296
  return seed / 4294967296
}

describe('Draft-Angebot', () => {
  it('bietet 3 verschiedene, bekannte Karten an', () => {
    for (let s = 1; s < 50; s++) {
      const o = drawOffer(seeded(s))
      expect(o).toHaveLength(3)
      expect(new Set(o).size).toBe(3)
      expect(o.every((id) => CARDS.some((c) => c.id === id))).toBe(true)
    }
  })
  it('vermeidet die zuletzt gespielten Karten', () => {
    const recent = ['tempo', 'halt']
    for (let s = 1; s < 60; s++) expect(drawOffer(seeded(s), recent).some((id) => recent.includes(id))).toBe(false)
  })
  it('seltene Karten kommen seltener als gewöhnliche', () => {
    const count = { common: 0, rare: 0, epic: 0 }
    for (let s = 1; s <= 600; s++) for (const id of drawOffer(seeded(s * 7))) count[CARDS.find((c) => c.id === id)!.rarity]++
    expect(count.common / 5).toBeGreaterThan(count.rare / 5) // je Karte gerechnet
    expect(count.rare).toBeGreaterThan(count.epic)
  })
  it('ist bei gleichem Zufall gleich', () => {
    expect(drawOffer(seeded(5))).toEqual(drawOffer(seeded(5)))
  })
})
