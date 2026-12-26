import { describe, expect, it } from 'vitest'
import { ACHIEVEMENTS } from '../config/achievements'
import { RANKS, STREAK } from '../config/balance'
import { FEATURE_UNLOCKS, FREEZE_REWARDS, THEMES } from '../config/rewards'
import { rankForLevel } from './level'
import { activeTheme, availableTitles, bonusFreezes, currentTitle, isUnlocked, rewardState } from './rewards'
import { computeStreak } from './streak'

const none = new Set<string>()

describe('Belohnungen', () => {
  it('Konfiguration ist stimmig', () => {
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length)
    expect(THEMES[0].unlock).toBeNull()
    for (const t of THEMES) {
      if (t.unlock && 'rank' in t.unlock) expect(RANKS[t.unlock.rank]).toBeDefined()
      if (t.unlock && 'achievement' in t.unlock) {
        const id = t.unlock.achievement
        expect(ACHIEVEMENTS.find((a) => a.id === id)?.hidden).toBe(true)
      }
    }
    for (const f of FREEZE_REWARDS) expect(RANKS[f.rank]).toBeDefined()
    const levels = FEATURE_UNLOCKS.map((f) => f.level)
    expect(levels).toEqual([...levels].sort((a, b) => a - b))
  })

  it('Themes: Standard immer frei, Rang- und Geheim-Themes erst nach Bedingung', () => {
    const s0 = rewardState(1, none)
    expect(isUnlocked(THEMES[0].unlock, s0)).toBe(true)
    expect(activeTheme('cyan', s0).id).toBe('lime')
    expect(activeTheme('cyan', rewardState(10, none)).id).toBe('cyan')
    expect(activeTheme('dawn', rewardState(100, none)).id).toBe('lime')
    expect(activeTheme('dawn', rewardState(1, new Set(['x-early']))).id).toBe('dawn')
    expect(activeTheme('gibtsnicht', s0).id).toBe('lime')
  })

  it('Titel: Rangtitel bis zum eigenen Rang, Abzeichen erst ab "selten"', () => {
    const s = rewardState(25, new Set(['w1', 'w50']))
    const labels = availableTitles(s).map((t) => t.label)
    expect(labels).toEqual(['Steinklopfer', 'Redstone-Tüftler', 'Diamantgräber', 'Stammgast'])
    expect(currentTitle('ach:w50', 25, s)).toBe('Stammgast')
    expect(currentTitle('ach:w500', 25, s)).toBe('Diamantgräber')
    expect(currentTitle(undefined, 3, rewardState(3, none))).toBe(rankForLevel(3).title)
  })

  it('Freeze-Plätze wachsen mit dem Rang', () => {
    expect(bonusFreezes(0)).toBe(0)
    expect(bonusFreezes(2)).toBe(1)
    expect(bonusFreezes(5)).toBe(2)
    expect(bonusFreezes(9)).toBe(FREEZE_REWARDS.length)
  })

  it('Streak mit Bonus-Freezes: höherer Start-Vorrat fängt mehr Fehltage ab', () => {
    const mo = 20000 - (20000 % 7) // ein Montag
    const plan = [{ day: mo, trainingDays: [0, 1, 2] }]
    // Woche 1 komplett, Woche 2 gar nichts, Woche 3 wieder da
    const days = [mo, mo + 1, mo + 2, mo + 14, mo + 15, mo + 16]
    const today = mo + 21
    const without = computeStreak(plan, days, today)
    expect(without.freezes).toBeLessThan(STREAK.startFreezes + 3)
    const withBonus = computeStreak(plan, days, today, 3)
    // Ohne Bonus bricht die Streak in der leeren Woche ab, mit Bonus bleibt sie bestehen
    expect(withBonus.days).toBeGreaterThan(without.days)
  })
})
