import { describe, expect, it } from 'vitest'
import { DROPS, SEASON, prestigeMultiplier } from '../config/balance'
import { SEASONS, SEASON_PATH } from '../config/seasons'
import { rollDrop } from './drops'
import type { WorkoutFact } from './facts'
import { buildReview, periodOf, periodsWithTraining, previousPeriod, weightComparison, type ReviewData } from './review'
import { DROP_POOL, describeItem, featureOpen, isUnlocked, rewardState } from './rewards'
import { THEMES } from '../config/rewards'
import { bossHp, questTypes, seasonAt, seenPoints, seasonState, stageItem, type SeasonContext } from './season'

const mo = 20000 - ((20000 + 3) % 7) // ein Montag

const fact = (day: number, p: Partial<WorkoutFact> = {}): WorkoutFact => ({
  id: day, day, session: 'Push', minutes: 60, counted: true, share: 0.25, volumeKg: 5000, km: 0, sets: 15, mobilitySets: 0,
  exerciseIds: ['bankdruecken'], setsByExercise: { bankdruecken: 15 }, records: [], ...p,
})
/** `weeks` Wochen mit je `perWeek` Einheiten bei `days` geplanten Tagen. */
const training = (days: number, weeks: number, perWeek = days) =>
  Array.from({ length: weeks }, (_, w) => Array.from({ length: perWeek }, (_, i) => fact(mo + w * 7 + i, { id: w * 10 + i, share: 1 / days }))).flat()
const ctx = (p: Partial<SeasonContext> = {}): SeasonContext => ({
  anchorDay: mo + 2, today: mo + 69, daysPerWeek: 4, focus: 'gym', workouts: [], dailyQuestDays: [], loggedQuests: new Set(), ...p,
})

describe('Saison-Boss-Anzeige', () => {
  it('merkt sich gezeigte Treffer je Saison', () => {
    expect(seenPoints(null, 0, 120)).toBe(0)
    expect(seenPoints('0:100', 0, 120)).toBe(100)
    expect(seenPoints('0:700', 1, 40)).toBe(0) // neue Saison
    expect(seenPoints('0:700', 0, 40)).toBe(40) // Fortschritt zurückgesetzt
    expect(seenPoints('kaputt', 0, 40)).toBe(0)
  })
  it('zeigt erst beim Sieg 0 Prozent', () => {
    expect([bossHp(0, 750), bossHp(749, 750), bossHp(750, 750), bossHp(900, 750)]).toEqual([100, 1, 0, 0])
  })
})

describe('Saisons', () => {
  it('dauern 8 bis 12 Wochen und wechseln der Reihe nach', () => {
    expect(SEASON.weeks).toBeGreaterThanOrEqual(8)
    expect(SEASON.weeks).toBeLessThanOrEqual(12)
    expect(seasonAt(mo + 2, mo + 2)).toMatchObject({ index: 0, start: mo, week: 1, name: SEASONS[0].name })
    expect(seasonAt(mo + 2, mo + 69).daysLeft).toBe(0)
    expect(seasonAt(mo + 2, mo + 70).def.id).toBe(SEASONS[1].id)
    expect(seasonAt(mo, mo + 70 * SEASONS.length).name).toBe(`${SEASONS[0].name} II`)
  })

  for (const days of [1, 2, 3, 4, 5, 6, 7]) {
    it(`${days} Tage/Woche: Boss fällt auch mit zwei Wochen Pause, aber nicht in halber Zeit`, () => {
      expect(seasonState(ctx({ daysPerWeek: days, workouts: training(days, 8) })).defeated).toBe(true)
      expect(seasonState(ctx({ daysPerWeek: days, workouts: training(days, 5) })).defeated).toBe(false)
    })
  }

  it('Extra-Tage: genau ein Bonus pro Monat, sonst keine Punkte über die Planwoche hinaus', () => {
    const base = seasonState(ctx({ workouts: training(4, 3) }))
    const more = seasonState(ctx({ workouts: training(4, 3, 7) }))
    const quests = (s: typeof base) => s.quests.filter((q) => q.done).length * SEASON.questPoints
    // 3 Wochen im gleichen Monat: nur ein Bonus, egal wie viele Extra-Tage
    expect(more.points - quests(more)).toBe(base.points - quests(base) + SEASON.extraDayPoints)
    // Ohne volle Planwoche davor kein Bonus
    const partial = [fact(mo, { share: 0.25 }), fact(mo + 1, { share: 0.25 })]
    expect(seasonState(ctx({ workouts: partial })).points).toBe(seasonState(ctx({ workouts: [partial[0]] })).points + Math.round(SEASON.pointsPerWeek * 0.25))
  })

  it('Quests passen zum Fokus und bleiben nach dem Verbuchen erledigt', () => {
    for (const def of SEASONS) {
      for (const focus of ['gym', 'run', 'both'] as const) expect(new Set(questTypes(def, focus)).size).toBe(3)
      expect(questTypes(def, 'gym')).not.toContain('km')
      expect(questTypes(def, 'run')).not.toContain('volume')
    }
    const s = seasonState(ctx({ loggedQuests: new Set(['season:0:variety']) }))
    expect(s.quests.find((q) => q.id === 'season:0:variety')?.done).toBe(true)
    expect(s.points).toBe(SEASON.questPoints)
  })

  it('jede Stufe hat ein echtes Stück', () => {
    for (let i = 0; i < SEASONS.length; i++) {
      const info = seasonAt(mo, mo + i * 70)
      for (const { stage } of SEASON_PATH) {
        const item = stageItem(info, stage)!
        if (item !== 'drop') expect(describeItem(item).kind).not.toBe('Sammelstück')
      }
    }
  })
})

describe('Überraschungs-Funde', () => {
  const base = { share: 0.25, weeksSinceLast: 0.25, owned: new Set<string>(), hadDrop: false, freezes: 1 }
  it('erster Fund ist garantiert, Extra-Einheiten bringen keine Chance', () => {
    expect(rollDrop({ ...base, rnd: () => 0.99 })).toBeNull()
    expect(rollDrop({ ...base, weeksSinceLast: DROPS.firstWithinWeeks, rnd: () => 0.99 })).not.toBeNull()
    expect(rollDrop({ ...base, share: 0, weeksSinceLast: 9, rnd: () => 0 })).toBeNull()
  })
  it('keine Dopplungen, danach Freezes bis zur Obergrenze', () => {
    const all = new Set(DROP_POOL)
    const rest = new Set(DROP_POOL.slice(1))
    expect(rollDrop({ ...base, hadDrop: true, weeksSinceLast: 5, owned: rest, rnd: () => 0.5 })).toBe(DROP_POOL[0])
    expect(rollDrop({ ...base, weeksSinceLast: 5, owned: all, rnd: () => 0.5 })).toBe('freeze')
    expect(rollDrop({ ...base, weeksSinceLast: 5, owned: all, freezes: DROPS.maxFreezeStock, rnd: () => 0.5 })).toBeNull()
  })
})

describe('Prestige', () => {
  it('nimmt keine Belohnung weg und der Bonus ist gedeckelt', () => {
    const s = rewardState(1, new Set(), new Set(), 1)
    for (const t of THEMES) if (t.unlock && 'rank' in t.unlock) expect(isUnlocked(t.unlock, s)).toBe(true)
    expect(featureOpen('year-review', 1, 1)).toBe(true)
    expect(featureOpen('year-review', 1)).toBe(false)
    expect(prestigeMultiplier(0)).toBe(1)
    expect(prestigeMultiplier(99)).toBe(prestigeMultiplier(5))
  })
})

describe('Rückblicke', () => {
  const data = (workouts: WorkoutFact[]): ReviewData => ({
    workouts, xpLog: [], quests: [], achievementTimes: [], plan: [{ day: 0, trainingDays: [0, 1, 2, 3] }], today: mo + 100,
  })
  it('Zeiträume grenzen lückenlos aneinander', () => {
    for (const kind of ['week', 'month', 'year'] as const) {
      const p = periodOf(kind, mo)
      expect(previousPeriod(p).end).toBe(p.start)
      expect(p.start).toBeLessThanOrEqual(mo)
      expect(p.end).toBeGreaterThan(mo)
    }
  })
  it('Woche: Summen, Plan, Rekorde und Vergleich', () => {
    const r = buildReview(
      data([fact(mo - 7), fact(mo, { records: ['kniebeugen'] }), fact(mo + 1, { volumeKg: 9000 }), fact(mo + 7), fact(mo + 2, { counted: false })]),
      periodOf('week', mo),
    )
    expect(r).toMatchObject({ workouts: 2, volumeKg: 14000, records: 1, planned: 4, recordExercises: ['kniebeugen'] })
    expect(r.biggest?.volumeKg).toBe(9000)
    expect(r.previous.workouts).toBe(1)
  })
  it('leere Zeiträume tauchen nicht auf', () => {
    expect(periodsWithTraining('week', [fact(mo), fact(mo + 21), fact(mo + 28, { counted: false })]).map((p) => p.start)).toEqual([mo + 21, mo])
  })
  it('Prestige-Neustart zählt nicht als verlorene XP', () => {
    const at = new Date(2026, 5, 10, 12).getTime()
    const p = periodOf('month', Math.floor(Date.UTC(2026, 5, 10) / 86400000))
    const r = buildReview({ ...data([]), xpLog: [{ at, amount: 50, source: 'set' }, { at, amount: -459640, source: 'prestige' }] }, p)
    expect(r.xp).toBe(50)
  })
  it('anschaulicher Vergleich', () => {
    expect(weightComparison(100)).toBeNull()
    expect(weightComparison(5000)).toContain('ein Elefant')
    expect(weightComparison(20000)).toContain('4 Elefanten')
  })
})
