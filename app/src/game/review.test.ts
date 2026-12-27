import { describe, expect, it } from 'vitest'
import { dayNumber } from '../lib/date'
import { periodFinds, periodOf } from './review'

const at = (d: number) => new Date(2026, 10, d, 12).getTime()
const november = periodOf('month', dayNumber(at(10)))

describe('Funde im Rückblick', () => {
  it('nimmt den seltensten Schatz und zählt nur den Zeitraum', () => {
    const f = periodFinds(
      [
        { item: 'sattel', foundAt: at(3), value: 900 },
        { item: 'enderperle', foundAt: at(5), value: 100 },
        { item: 'sattel', foundAt: new Date(2026, 9, 31, 12).getTime(), value: 5000 },
      ],
      [{ at: at(2), soldFor: 50, block: { kohle: 1 } }, { at: at(4) }, { at: new Date(2026, 11, 1, 12).getTime(), soldFor: 99 }],
      november,
    )
    expect(f.treasures).toBe(2)
    expect(f.blocks).toBe(1)
    expect(f.sold).toBe(50)
    expect(['sattel', 'enderperle']).toContain(f.best)
  })
  it('ist ohne Funde leer', () => {
    expect(periodFinds([], [], november)).toEqual({ best: null, treasures: 0, blocks: 0, sold: 0 })
  })
})
