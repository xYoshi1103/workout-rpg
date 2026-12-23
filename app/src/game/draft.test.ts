import { describe, expect, it } from 'vitest'
import { CARDS, unlockedCards } from '../config/draft'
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
  it('seltene Karten kommen je Karte seltener als gewöhnliche', () => {
    const count = { common: 0, rare: 0, epic: 0 }
    for (let s = 1; s <= 900; s++) for (const id of drawOffer(seeded(s * 7))) count[CARDS.find((c) => c.id === id)!.rarity]++
    const per = (r: keyof typeof count) => count[r] / unlockedCards(0).filter((c) => c.rarity === r).length
    expect(per('common')).toBeGreaterThan(per('rare'))
    expect(per('rare')).toBeGreaterThan(per('epic'))
  })
  it('zieht nur aus dem übergebenen Deck und nie gesperrte Karten', () => {
    const deck = CARDS.filter((c) => ['tempo', 'halt', 'atem', 'griff'].includes(c.id))
    for (let s = 1; s < 40; s++) {
      expect(drawOffer(seeded(s), [], 3, deck).every((id) => deck.some((c) => c.id === id))).toBe(true)
      expect(drawOffer(seeded(s)).every((id) => !CARDS.find((c) => c.id === id)!.unlockAfter)).toBe(true)
    }
  })
  it('ist bei gleichem Zufall gleich', () => {
    expect(drawOffer(seeded(5))).toEqual(drawOffer(seeded(5)))
  })
})
