import { describe, expect, it } from 'vitest'
import { bestRecords, strikeSteps } from './celebrate'

describe('Feiern nach der Übung', () => {
  it('fasst Rekorde je Art zusammen: bester Wert, Vergleich mit dem Stand vorher', () => {
    expect(bestRecords([
      [{ type: 'weight', value: 62.5, previous: 60 }],
      [{ type: 'weight', value: 65, previous: 62.5 }, { type: 'oneRm', value: 80, previous: 75 }],
      [{ type: 'weight', value: 64, previous: 60 }],
    ])).toEqual([{ type: 'weight', value: 65, previous: 60 }, { type: 'oneRm', value: 80, previous: 75 }])
  })
  it('nimmt bei der Pace den kleineren Wert', () => {
    expect(bestRecords([[{ type: 'pace', value: 300, previous: 330 }], [{ type: 'pace', value: 290, previous: 300 }]]))
      .toEqual([{ type: 'pace', value: 290, previous: 330 }])
  })
  it('verteilt die Schläge auf die Hiebe und endet beim Endstand', () => {
    expect(strikeSteps(4, 8, 4)).toEqual([5, 6, 7, 8])
    expect(strikeSteps(0, 24, 5)).toEqual([5, 10, 14, 19, 24])
    expect(strikeSteps(3, 29, 1)).toEqual([29])
  })
})
