import { describe, expect, it } from 'vitest'
import { totalXpForLevel, xpToNext } from './level'
import { expectedWeeklyXp, weeksToLevels, weeksToMonths } from './simulate'

const months = (days: number, adherence: number, quests = true) =>
  weeksToLevels([10, 25, 50, 100], days, adherence, quests).map(weeksToMonths)

describe('Balance: Level-Ziele', () => {
  for (const days of [1, 2, 3, 4, 5, 6, 7]) {
    for (const adherence of [1, 0.9, 0.85]) {
      it(`${days} Tage/Woche, ${adherence * 100} % Planerfüllung`, () => {
        const [, l25, l50, l100] = months(days, adherence)
        expect(l25).toBeGreaterThanOrEqual(3)
        expect(l25).toBeLessThanOrEqual(4)
        expect(l50).toBeGreaterThanOrEqual(10)
        expect(l50).toBeLessThanOrEqual(14)
        expect(l100).toBeGreaterThanOrEqual(24)
        expect(l100).toBeLessThanOrEqual(36)
      })
    }
  }

  it('erstes Workout reicht bei 4 Tagen/Woche für Level 2', () => {
    expect(expectedWeeklyXp(1, 4, 1, false).training / 4).toBeGreaterThanOrEqual(xpToNext(1))
  })

  it('druckt die Rechnung', () => {
    const f = (n: number) => n.toFixed(1).padStart(6)
    const lines = ['XP gesamt: ' + [10, 25, 50, 100].map((l) => `L${l}=${totalXpForLevel(l)}`).join('  ')]
    for (const w of [1, 13, 40, 100]) {
      const x = expectedWeeklyXp(w, 4)
      lines.push(`Woche ${w}: ` + Object.entries(x).map(([k, v]) => `${k}=${Math.round(v)}`).join('  '))
    }
    lines.push('Monate bis   L10    L25    L50   L100')
    for (const a of [1, 0.85]) for (const d of [1, 2, 3, 4, 5, 6, 7]) lines.push(`${d} Tage ${a * 100}%`.padEnd(12) + months(d, a).map(f).join(' '))
    lines.push('ohne Quests '.padEnd(12) + months(4, 1, false).map(f).join(' '))
    if (import.meta.env.MODE === 'tabelle') console.log(lines.join('\n'))
    expect(lines.length).toBeGreaterThan(5)
  })
})
