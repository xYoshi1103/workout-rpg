import { describe, expect, it } from 'vitest'
import { shareFacts } from './shareCard'

const base = { volumeKg: 0, km: 0, cardioMin: 0, sets: 0, seconds: 2880, streakDays: 5 }

describe('Workout-Bild', () => {
  it('zeigt beim Krafttraining das bewegte Gewicht', () => {
    const f = shareFacts({ ...base, volumeKg: 6800, sets: 14 }, 'kg', 'km')
    expect([f.big, f.bigLabel]).toEqual(['6,8', 'Tonnen bewegt'])
    expect(f.stats.map((s) => `${s.value} ${s.label}`)).toEqual(['14 Sätze', '48 Minuten', '5 Tage Streak'])
  })
  it('zeigt beim Laufen die Strecke und keine Sätze', () => {
    const f = shareFacts({ ...base, km: 5 }, 'kg', 'km')
    expect(f.bigLabel).toContain('gelaufen')
    expect(f.stats).toHaveLength(2)
  })
  it('zeigt sonst die Cardio-Minuten', () => {
    expect(shareFacts({ ...base, cardioMin: 30 }, 'kg', 'km').big).toBe('30')
  })
})
