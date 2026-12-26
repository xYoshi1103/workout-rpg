import { describe, expect, it } from 'vitest'
import { MAX_LEVEL } from '../config/balance'
import { levelFromXp, nextRank, titleForLevel, totalXpForLevel, xpToNext } from './level'

describe('XP-Kurve', () => {
  it('steigt mit jedem Level', () => {
    for (let l = 1; l < MAX_LEVEL - 1; l++) expect(xpToNext(l + 1)).toBeGreaterThan(xpToNext(l))
  })

  it('startet bei Level 1 mit 0 XP', () => {
    const i = levelFromXp(0)
    expect(i.level).toBe(1)
    expect(i.xpInto).toBe(0)
    expect(i.xpRemaining).toBe(xpToNext(1))
  })

  it('ist konsistent mit totalXpForLevel', () => {
    for (const l of [2, 10, 25, 50, 100]) {
      expect(levelFromXp(totalXpForLevel(l)).level).toBe(l)
      if (l > 1) expect(levelFromXp(totalXpForLevel(l) - 1).level).toBe(l - 1)
    }
  })

  it('bleibt bei Max-Level stehen', () => {
    const i = levelFromXp(totalXpForLevel(MAX_LEVEL) + 99999)
    expect(i.level).toBe(MAX_LEVEL)
    expect(i.isMax).toBe(true)
  })

  it('ignoriert negative XP', () => {
    expect(levelFromXp(-50).level).toBe(1)
  })
})

describe('Rangstufen', () => {
  it('wechselt alle 10 Level', () => {
    expect(titleForLevel(1)).toBe('Steinklopfer')
    expect(titleForLevel(9)).toBe('Steinklopfer')
    expect(titleForLevel(14)).toBe('Redstone-Tüftler')
    expect(titleForLevel(100)).toBe('Minenlegende')
  })

  it('nennt den naechsten Titel', () => {
    expect(nextRank(14)).toEqual({ title: 'Diamantgräber', atLevel: 20 })
    expect(nextRank(95)).toBeNull()
  })
})
