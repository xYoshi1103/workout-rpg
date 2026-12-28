import { describe, expect, it } from 'vitest'
import { bodyMap, bodyView } from './bodyMap'

describe('Figur', () => {
  it('Push von vorn, Pull von hinten, Beine als Beine', () => {
    expect(bodyMap(['bankdruecken', 'trizepsdruecken'])).toEqual({ side: 'front', crop: 'upper', heat: { brust: 'hot', trizeps: 'hot', schultern: 'warm' } })
    expect(bodyMap(['rudern', 'latziehen', 'bizepscurls'])).toMatchObject({ side: 'back', crop: 'upper', heat: { ruecken: 'hot', bizeps: 'hot' } })
    expect(bodyMap(['kniebeuge', 'beinstrecker', 'wadenheben'])).toMatchObject({ side: 'front', crop: 'legs' })
    expect(bodyMap(['beinbeuger', 'hip-thrust'])).toMatchObject({ side: 'back', crop: 'legs' })
    expect(bodyMap(['fahrrad'])).toMatchObject({ crop: 'legs', heat: { quads: 'hot' } })
    expect(bodyMap([])).toEqual({ side: 'front', crop: 'upper', heat: {} })
  })

  it('waehlt das passende Koerperbild', () => {
    expect(bodyView(bodyMap(['bankdruecken']))).toBe('front')
    expect(bodyView(bodyMap(['rudern']))).toBe('back')
    expect(bodyView(bodyMap(['kniebeuge']))).toBe('legs')
    expect(bodyView(bodyMap(['beinbeuger']))).toBe('legs-back')
  })

  it('zeigt Po, Beinbeuger und Waden von hinten', () => {
    expect(bodyView(bodyMap(['hip-thrust']))).toBe('legs-back')
    expect(bodyView(bodyMap(['wadenheben']))).toBe('legs-back')
    expect(bodyView(bodyMap(['kniebeuge', 'wadenheben']))).toBe('legs')
  })
})
