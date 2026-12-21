import { describe, expect, it } from 'vitest'
import { epley1RM, paceSecPerKm, setVolume } from './strength'

describe('Kraft-Berechnungen', () => {
  it('Epley: 100 kg x 6 = 120 kg', () => {
    expect(epley1RM(100, 6)).toBeCloseTo(120)
  })
  it('1 Wiederholung = Gewicht', () => {
    expect(epley1RM(140, 1)).toBe(140)
  })
  it('0 bei ungueltigen Werten', () => {
    expect(epley1RM(0, 5)).toBe(0)
    expect(epley1RM(50, 0)).toBe(0)
  })
  it('Volumen', () => {
    expect(setVolume(90, 8)).toBe(720)
    expect(setVolume(-5, 8)).toBe(0)
  })
  it('Pace', () => {
    expect(paceSecPerKm(1800, 5)).toBe(360)
    expect(paceSecPerKm(1800, 0)).toBe(0)
  })
})
