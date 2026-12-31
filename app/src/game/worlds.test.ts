import { describe, expect, it } from 'vitest'
import { WORLDS } from '../config/worlds'
import { activeWorld, contrast } from './worlds'

describe('Farbwelten', () => {
  it.each(WORLDS.map((w) => [w.name, w.colors] as const))('%s ist gut lesbar', (_, c) => {
    for (const bg of [c.bg, c.card, c.hero]) {
      expect(contrast('#f2f4ff', bg)).toBeGreaterThan(7)
      expect(contrast(c.muted, bg)).toBeGreaterThan(4.5)
      expect(contrast(c.cyan, bg)).toBeGreaterThan(4.5)
      expect(contrast(c.violet, bg)).toBeGreaterThan(4.5)
    }
    expect(contrast(c.muted, c.glow)).toBeGreaterThan(3)
    expect(contrast('#0b0d1a', c.violet)).toBeGreaterThan(4.5)
    expect(contrast('#f2f4ff', c.key)).toBeGreaterThan(4.5)
  })
  it('unbekannte Welten fallen auf die erste zurück, alle anderen sind frei', () => {
    expect(activeWorld(undefined).id).toBe('neon')
    expect(activeWorld('gibtsnicht').id).toBe('neon')
    for (const w of WORLDS) expect(activeWorld(w.id)).toBe(w)
  })
})
