import { expect, it } from 'vitest'
import { DROPS } from '../config/balance'
import { levelFromXp } from './level'
import { DROP_POOL } from './rewards'
import { expectedWeeklyXp } from './simulate'

/** Level am Ende jedes Monats für ROADMAP.md (npm run xp-tabelle zeigt sie an). */
it('Level pro Monat im ersten Jahr wachsen stetig', () => {
  const levels = (adherence: number) => {
    let xp = 0
    const out: number[] = []
    for (let week = 1, month = 1; month <= 12; week++) {
      xp += expectedWeeklyXp(week, 4, adherence).total
      if (week >= month * 4.348) {
        out.push(levelFromXp(xp).level)
        month++
      }
    }
    return out
  }
  const full = levels(1)
  const most = levels(0.85)
  if (import.meta.env.MODE === 'tabelle') console.log('100 %', full.join(' '), '\n 85 %', most.join(' '), '\nFunde', DROP_POOL.length, 'je Woche', DROPS.perWeek)
  for (const l of [full, most]) for (let i = 1; i < 12; i++) expect(l[i]).toBeGreaterThan(l[i - 1])
})
