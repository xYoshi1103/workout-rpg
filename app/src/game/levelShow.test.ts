import { describe, expect, it } from 'vitest'
import { MAX_LEVEL, RANKS } from '../config/balance'
import { levelShow } from './levelShow'

describe('levelShow', () => {
  it('zeigt den Weg bis zum nächsten Rang', () => {
    expect(levelShow(2, 3)).toEqual({ fromRank: 0, rank: 0, rankUp: false, steps: 9, filled: 2, left: 7, next: { rank: 1, title: RANKS[1].title } })
  })
  it('erkennt einen neuen Rang, auch wenn mehrere Level auf einmal kommen', () => {
    const s = levelShow(8, 11)
    expect(s.rankUp).toBe(true)
    expect([s.fromRank, s.rank, s.filled, s.left]).toEqual([0, 1, 1, 9])
  })
  it('letzter Rang endet beim Höchstlevel', () => {
    expect(levelShow(92, 93).next).toBeNull()
    expect(levelShow(92, 93).left).toBe(MAX_LEVEL - 93)
    expect(levelShow(MAX_LEVEL - 1, MAX_LEVEL)).toMatchObject({ left: 0, filled: MAX_LEVEL - RANKS[RANKS.length - 1].fromLevel })
  })
})
