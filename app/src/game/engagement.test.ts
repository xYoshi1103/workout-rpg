import { describe, expect, it } from 'vitest'
import { WHEEL } from '../config/engagement'
import { GEAR } from '../config/rewards'
import { REGIONS } from '../config/journey'
import { TALENTS } from '../config/talents'
import type { SetRecord } from '../db/types'
import { compareLoad, nextCompare } from './compare'
import { ghostDelta, ghostFor } from './ghost'
import { bestWeight, goalMarks, goalState } from './goals'
import { canBuyTalent, equippedGear, talentEffects, talentPointsEarned, talentPointsSpent } from './hero'
import { journeyAt } from './journey'
import { allMastery, masteryLevel, masteryOf, masteryTier } from './mastery'
import { DROP_POOL } from './rewards'
import { missedSpins, spinWheel } from './wheel'

const DAY = 86400000
let id = 0
const set = (o: Partial<SetRecord>): SetRecord => ({
  id: ++id, workoutId: 1, exerciseId: 'bench', loggedAt: 0, warmup: false, weightKg: 60, reps: 8, ...o,
})

describe('Ziele', () => {
  it('Etappen: gerundet, aufsteigend, letzte = Ziel', () => {
    const m = goalMarks({ startKg: 60, targetKg: 100 })
    expect(m).toEqual([70, 80, 90, 100])
    expect(goalMarks({ startKg: 0, targetKg: 10 }).at(-1)).toBe(10)
  })
  it('kleine Abstände ergeben keine doppelten Etappen', () => {
    const m = goalMarks({ startKg: 97.5, targetKg: 100 })
    expect(new Set(m).size).toBe(m.length)
    expect(m.at(-1)).toBe(100)
  })
  it('Bestgewicht ignoriert Aufwärmsätze und andere Übungen', () => {
    const sets = [set({ weightKg: 90, warmup: true }), set({ weightKg: 70 }), set({ exerciseId: 'squat', weightKg: 150 })]
    expect(bestWeight(sets, 'bench')).toBe(70)
  })
  it('Bestgewicht vor einem Zeitpunkt', () => {
    const sets = [set({ weightKg: 70, loggedAt: 5 }), set({ weightKg: 80, loggedAt: 20 })]
    expect(bestWeight(sets, 'bench', 10)).toBe(70)
  })
  it('Zustand: erreichte Etappen und nächste', () => {
    const g = { startKg: 60, targetKg: 100 }
    expect(goalState(g, 60).reached).toBe(0)
    const s = goalState(g, 82.5)
    expect(s.reached).toBe(2)
    expect(s.next).toBe(90)
    expect(goalState(g, 100).done).toBe(true)
  })
})

describe('Meisterschaft', () => {
  it('Stufen wachsen quadratisch, mit Obergrenze', () => {
    expect(masteryLevel(0)).toBe(0)
    expect(masteryLevel(5)).toBe(1)
    expect(masteryLevel(125)).toBe(5)
    expect(masteryLevel(1e9)).toBe(50)
  })
  it('Aufwärmsätze zählen nicht, Rekorde geben Extrapunkte', () => {
    const sets = [set({ warmup: true }), set({}), set({ prs: ['weight'] })]
    expect(masteryOf('bench', sets).points).toBe(1 + 6)
  })
  it('Rangnamen', () => {
    expect(masteryTier(4)).toBe('')
    expect(masteryTier(5)).toBe('Bronze')
    expect(masteryTier(12)).toBe('Silber')
  })
  it('sortiert nach Punkten', () => {
    const sets = [set({}), set({ exerciseId: 'squat' }), set({ exerciseId: 'squat' })]
    expect(allMastery(sets)[0].exerciseId).toBe('squat')
  })
})

describe('Vergleiche', () => {
  it('wählt den größten passenden', () => {
    expect(compareLoad(2)).toBeNull()
    expect(compareLoad(30000)?.text).toBe('Das ist so viel wie 2 Linienbusse.')
    expect(compareLoad(5000)?.text).toBe('Das ist so viel wie ein Elefant.')
  })
  it('nächster Vergleich', () => {
    expect(nextCompare(4900)?.missingKg).toBe(100)
    expect(nextCompare(1e12)).toBeNull()
  })
})

describe('Geist-Rennen', () => {
  const now = 100 * DAY
  it('bevorzugt einen Satz von vor mindestens drei Wochen', () => {
    const h = [set({ workoutId: 1, loggedAt: now - 30 * DAY, weightKg: 70 }), set({ workoutId: 2, loggedAt: now - 3 * DAY, weightKg: 80 })]
    const g = ghostFor(h, 'bench', 9, now)!
    expect(g.label).toBe('Vormonat')
    expect(g.set.weightKg).toBe(70)
  })
  it('sonst das letzte Mal; das laufende Workout zählt nicht', () => {
    const h = [set({ workoutId: 2, loggedAt: now - 3 * DAY, weightKg: 80 }), set({ workoutId: 9, loggedAt: now, weightKg: 100 })]
    const g = ghostFor(h, 'bench', 9, now)!
    expect(g.label).toBe('Letztes Mal')
    expect(g.set.weightKg).toBe(80)
  })
  it('kein Verlauf = kein Geist', () => {
    expect(ghostFor([], 'bench', 1, now)).toBeNull()
  })
  it('Abstand in Prozent', () => {
    const g = ghostFor([set({ workoutId: 1, loggedAt: 0, weightKg: 100, reps: 5 })], 'bench', 2, now)!
    expect(ghostDelta(100, 5, g)).toBe(0)
    expect(ghostDelta(110, 5, g)).toBeGreaterThan(5)
    expect(ghostDelta(90, 5, g)).toBeLessThan(0)
  })
  it('Eigengewicht: es zählen die Wiederholungen', () => {
    const g = ghostFor([set({ workoutId: 1, loggedAt: 0, weightKg: 0, reps: 10 })], 'pullup', 2, now)
    expect(g).toBeNull() // andere Übung
    const g2 = ghostFor([set({ workoutId: 1, exerciseId: 'pullup', loggedAt: 0, weightKg: 0, reps: 10 })], 'pullup', 2, now)!
    expect(ghostDelta(0, 12, g2)).toBe(20)
  })
})

describe('Glücksrad', () => {
  const base = { owned: new Set<string>(), freezes: 0, missed: 0, pity: WHEEL.pity }
  const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length] }

  it('Sammelstück bei niedriger Zufallszahl, Freeze in der Mitte, sonst Talentpunkt', () => {
    expect(spinWheel({ ...base, rnd: seq(0.1, 0, 0) }).kind).toBe('c')
    expect(spinWheel({ ...base, rnd: seq(0.4, 0) }).prize).toBe('freeze')
    expect(spinWheel({ ...base, rnd: seq(0.9, 0) }).prize).toBe('talent')
  })
  it('Garantie: nach genug Nieten kommt ein Sammelstück', () => {
    const r = spinWheel({ ...base, missed: WHEEL.pity - 1, rnd: seq(0.99, 0) })
    expect(r.kind).toBe('c')
    expect(DROP_POOL).toContain(r.prize)
  })
  it('Talent verkürzt die Garantie', () => {
    const r = spinWheel({ ...base, missed: 2, pity: talentEffects(new Set(['luck1', 'luck2'])).pity, rnd: seq(0.99, 0) })
    expect(r.kind).toBe('c')
  })
  it('landet immer auf einem Feld der passenden Art', () => {
    for (let k = 0; k < 50; k++) {
      const r = spinWheel({ ...base, rnd: Math.random })
      expect(WHEEL.segments[r.segment]).toBe(r.kind)
    }
  })
  it('leerer Topf und voller Vorrat: immer Talentpunkt', () => {
    const r = spinWheel({ ...base, owned: new Set(DROP_POOL), freezes: 5, missed: 9, rnd: seq(0.1) })
    expect(r.prize).toBe('talent')
  })
  it('keine Dopplungen', () => {
    const owned = new Set(DROP_POOL.slice(1))
    const r = spinWheel({ ...base, owned, missed: 9, rnd: seq(0.99, 0.5) })
    expect(r.prize).toBe(DROP_POOL[0])
  })
  it('zählt Nieten seit dem letzten Sammelstück', () => {
    expect(missedSpins([])).toBe(0)
    expect(missedSpins(['theme:x', 'talent', 'freeze'])).toBe(2)
    expect(missedSpins(['talent', 'theme:x'])).toBe(0)
  })
})

describe('Talente und Ausrüstung', () => {
  it('Wirkung ohne und mit Talenten', () => {
    expect(talentEffects(new Set()).pity).toBe(WHEEL.pity)
    const e = talentEffects(new Set(['luck1', 'collector2', 'double', 'stock']))
    expect(e.pity).toBe(WHEEL.pity - 1)
    expect(e.dropMult).toBe(1.5)
    expect(e.prSpin).toBe(true)
    expect(e.freezeStock).toBe(6)
  })
  it('Punkte: je 5 Level plus Glücksrad', () => {
    expect(talentPointsEarned(24, 2)).toBe(4 + 2)
    expect(talentPointsSpent(new Set(['luck1', 'luck2']))).toBe(3)
  })
  it('Kaufprüfung: Voraussetzung, Punkte', () => {
    const luck2 = TALENTS.find((t) => t.id === 'luck2')!
    expect(canBuyTalent(luck2, new Set(), 9)).toBe('locked')
    expect(canBuyTalent(luck2, new Set(['luck1']), 1)).toBe('points')
    expect(canBuyTalent(luck2, new Set(['luck1']), 2)).toBe('ok')
    expect(canBuyTalent(luck2, new Set(['luck2']), 9)).toBe('owned')
  })
  it('alle Voraussetzungen existieren', () => {
    for (const t of TALENTS) if (t.requires) expect(TALENTS.some((x) => x.id === t.requires)).toBe(true)
  })
  it('Ausrüstung: bestes Stück oder gewähltes', () => {
    const items = new Set(['gear:cap', 'gear:helm', 'gear:bar'])
    const g = equippedGear(items)
    expect(g.head?.id).toBe('helm')
    expect(g.weapon?.id).toBe('bar')
    expect(g.body).toBeNull()
    expect(equippedGear(items, { head: 'cap' }).head?.id).toBe('cap')
    expect(equippedGear(items, { head: 'crownx' }).head?.id).toBe('helm')
  })
  it('Ausrüstung liegt im Fundtopf', () => {
    for (const g of GEAR) expect(DROP_POOL).toContain(`gear:${g.id}`)
  })
})

describe('Reise', () => {
  it('Region je Level', () => {
    expect(journeyAt(1).region.name).toBe('Startdorf')
    expect(journeyAt(6).region.name).toBe('Kiefernwald')
    expect(journeyAt(99).region.name).toBe(REGIONS[REGIONS.length - 2].name)
    expect(journeyAt(100).next).toBeNull()
  })
  it('nach Prestige bleibt alles offen', () => {
    expect(journeyAt(1, 1).index).toBe(REGIONS.length - 1)
  })
  it('Regionen steigen aufsteigend', () => {
    REGIONS.forEach((r, i) => i && expect(r.level).toBeGreaterThan(REGIONS[i - 1].level))
  })
})
