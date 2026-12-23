import { describe, expect, it } from 'vitest'
import { CARD_BY_ID, CARDS, unlockedCards } from '../config/draft'
import { RELICS, RUN } from '../config/run'
import type { SetRecord } from '../db/types'
import {
  applyReward, bestOneRm, bossHp, bossOutcome, bossTarget, comboSize, comboState, drawRelics, drawRewards, phaseWeek, runChest, runMoment,
  starterDeck, weekRange, withPatience,
} from './run'
import { epley1RM } from './strength'

const seeded = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296
const set = (weightKg: number, reps: number, extra: Partial<SetRecord> = {}): SetRecord =>
  ({ workoutId: 1, exerciseId: 'bankdruecken', loggedAt: 0, warmup: false, weightKg, reps, ...extra })

describe('Ablauf eines Runs', () => {
  it('drei Aufbauwochen, eine leichte, eine Boss-Woche', () => {
    expect([0, 7, 14, 21, 28].map((d) => runMoment(100, 100 + d)!.phase)).toEqual(['build', 'build', 'build', 'light', 'boss'])
    expect(runMoment(100, 99)).toBeNull()
    expect(runMoment(100, 134)).toMatchObject({ week: 5, daysLeft: 1 })
    expect(runMoment(100, 135)).toBeNull()
  })
  it('Wochengrenzen passen zu den Phasen', () => {
    const { from, to } = weekRange(100, phaseWeek('light'))
    expect([from, to]).toEqual([121, 127])
    expect(runMoment(100, from)!.phase).toBe('light')
    expect(runMoment(100, to + 1)!.phase).toBe('boss')
  })
})

describe('Boss', () => {
  it('das Zielgewicht schlägt die alte Bestleistung immer, eine Stufe weniger nicht', () => {
    for (let best = 30; best < 250; best += 1.7) {
      const t = bossTarget(best, 2.5)
      expect(bossOutcome(epley1RM(t.weightKg, t.reps), best)).toBe('won')
      expect(bossOutcome(epley1RM(t.weightKg - 2.5, t.reps), best)).not.toBe('won')
    }
  })
  it('gleich gut wie früher gewinnt nicht: das Ziel liegt eine Stufe höher', () => {
    expect(bossTarget(epley1RM(80, 5), 2.5)).toEqual({ weightKg: 82.5, reps: 5 })
  })
  it('Lebenspunkte fallen auf 0, aber erst beim Sieg', () => {
    expect(bossHp(0, 100)).toBe(100)
    expect(bossHp(90, 100)).toBe(50)
    expect(bossHp(100, 100)).toBe(1)
    expect(bossHp(100.5, 100)).toBe(0)
  })
  it('Aufwärmen und Sätze mit sehr vielen Wiederholungen zählen nicht', () => {
    expect(bestOneRm([set(200, 5, { warmup: true }), set(100, 20), set(60, 5)])).toBeCloseTo(epley1RM(60, 5))
  })
  it('Abschluss-Truhe: nie leer nach genug Training, Sieg ist Gold', () => {
    expect([runChest(8, 'none'), runChest(8, 'stood'), runChest(8, 'won'), runChest(1, 'won')]).toEqual(['wood', 'silver', 'gold', null])
  })
})

describe('Deck', () => {
  it('Startdeck: bekannte, offene Karten, zwei je Typ', () => {
    const cards = starterDeck().map((c) => CARD_BY_ID[c.id])
    expect(cards.every((c) => c && !c.unlockAfter)).toBe(true)
    expect(comboState(cards.map((c) => c.id), 3).count).toEqual({ technik: 2, kraft: 2, fokus: 2 })
  })
  it('Belohnung: neue Karten und eine Verbesserung, nie doppelt oder gesperrt', () => {
    for (let s = 1; s < 60; s++) {
      const o = drawRewards(starterDeck(), 0, seeded(s))
      expect(new Set(o).size).toBe(3)
      expect(o.filter((x) => x.startsWith('plus:'))).toHaveLength(1)
      for (const x of o.filter((y) => y.startsWith('new:'))) {
        const c = CARD_BY_ID[x.slice(4)]
        expect(c.unlockAfter ?? 0).toBe(0)
        expect(RUN.starter).not.toContain(c.id)
      }
    }
  })
  it('volles Deck: nur Verbesserungen, danach nichts mehr', () => {
    const full = unlockedCards(0).map((c) => ({ id: c.id }))
    expect(drawRewards(full, 0, seeded(3)).every((x) => x.startsWith('plus:'))).toBe(true)
    expect(drawRewards(full.map((c) => ({ ...c, plus: true })), 0, seeded(3))).toEqual([])
  })
  it('anwenden: neue Karte kommt dazu, Verbesserung ändert nur eine', () => {
    expect(applyReward(starterDeck(), 'new:griff')).toHaveLength(7)
    expect(applyReward(starterDeck(), 'plus:halt').filter((c) => c.plus)).toEqual([{ id: 'halt', plus: true }])
    expect(applyReward(starterDeck(), 'new:halt')).toHaveLength(6)
  })
  it('jeder geschaffte Run schaltet Karten frei, am Ende sind alle offen', () => {
    for (let n = 1; n <= 4; n++) expect(unlockedCards(n).length).toBeGreaterThan(unlockedCards(n - 1).length)
    expect(unlockedCards(4)).toHaveLength(CARDS.length)
  })
  it('Relikte: drei verschiedene, keine schon vorhandenen', () => {
    const o = drawRelics(['geduld'], seeded(9))
    expect(new Set(o).size).toBe(3)
    expect(o).not.toContain('geduld')
    expect(o.every((id) => RELICS.some((r) => r.id === id))).toBe(true)
  })
})

describe('Kombos', () => {
  it('drei gleiche Typen, bei zwei Trainingstagen zwei. Nie mehr als der Plan hergibt', () => {
    expect([1, 2, 3, 6].map(comboSize)).toEqual([2, 2, 3, 3])
    expect(comboState(['tempo', 'halt', 'atem'], 3).done).toBeNull()
    expect(comboState(['tempo', 'halt', 'tiefe'], 3).done).toBe('technik')
  })
})

describe('Relikt Geduld', () => {
  const last = [{ weightKg: 60, reps: 12 }]
  const more = { weightKg: 62.5, reps: 8, kind: 'more-weight' as const }
  it('erst beim zweiten Mal gibt es mehr Gewicht', () => {
    expect(withPatience(more, null, last)).toEqual({ weightKg: 60, reps: 12, kind: 'hold' })
    expect(withPatience(more, { ...more }, last)).toEqual(more)
  })
  it('andere Vorschläge bleiben unberührt', () => {
    const reps = { weightKg: 60, reps: 10, kind: 'more-reps' as const }
    expect(withPatience(reps, null, last)).toEqual(reps)
  })
})
