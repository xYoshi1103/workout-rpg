import { describe, expect, it } from 'vitest'
import { LIMITS, XP, CARDIO } from '../config/balance'
import type { PlanEntry, SetRecord } from '../db/types'
import { dayNumber, weekStart, weekdayOf } from '../lib/date'
import { detectPRs, prRarity } from './pr'
import { computeStreak } from './streak'
import { suggestNext } from './suggest'
import { computeSetXp, isComeback, sessionBudget, streakMultiplier, workoutCounts } from './xp'

const DAY = 86400000
const set = (p: Partial<SetRecord>): SetRecord => ({
  workoutId: 1, exerciseId: 'x', loggedAt: 100 * DAY, warmup: false, weightKg: 100, reps: 5, ...p,
})

describe('Wochenbudget', () => {
  const week = (days: number, sessions: number) => {
    let used = 0
    let sum = 0
    for (let i = 0; i < sessions; i++) {
      const b = sessionBudget(days, used)
      used += b.share
      sum += b.factor
    }
    return sum
  }
  it('jede Planwoche ist gleich viel wert', () => {
    for (let d = 1; d <= 7; d++) expect(week(d, d)).toBeCloseTo(4)
  })
  it('Zusatzeinheiten zählen nur anteilig', () => {
    expect(week(3, 4) - week(3, 3)).toBeCloseTo((4 / 3) * LIMITS.overLimitFactor)
  })
  it('Umstellen auf 1 Tag und zurück bringt keinen Vorteil', () => {
    const a = sessionBudget(1, 0)
    const b = sessionBudget(4, a.share)
    expect(a.factor + b.factor).toBeLessThanOrEqual(4 + LIMITS.overLimitFactor)
  })
})

describe('Satz-XP', () => {
  const base = { bodyKg: 0, history: [], workoutSets: [], factor: 1, streakMult: 1, comebackMult: 1, hasPr: false, exerciseId: 'x' }
  it('ohne Historie Grundwert, Aufwärmen 0', () => {
    expect(computeSetXp({ ...base, set: set({}) }).total).toBe(XP.perSet)
    expect(computeSetXp({ ...base, set: set({ warmup: true }) }).total).toBe(0)
  })
  it('mehr Volumen als üblich gibt mehr, begrenzt nach oben und unten', () => {
    const history = [set({ workoutId: 9, loggedAt: 95 * DAY })]
    const xp = (p: Partial<SetRecord>) => computeSetXp({ ...base, history, set: set(p) }).set
    expect(xp({ reps: 6 })).toBe(36)
    expect(xp({ reps: 50 })).toBe(39)
    expect(xp({ reps: 1 })).toBe(21)
  })
  it('Sätze über dem Limit zählen anteilig', () => {
    const workoutSets = Array.from({ length: LIMITS.fullXpSetsPerWorkout }, () => set({}))
    expect(computeSetXp({ ...base, workoutSets, set: set({}) }).set).toBe(Math.round(XP.perSet * LIMITS.overLimitFactor))
  })
  it('ein 30-Minuten-Lauf ist so viel wert wie eine Gym-Einheit', () => {
    const run = set({ weightKg: 0, reps: 0, distanceKm: 5, durationSec: 1800 })
    expect(computeSetXp({ ...base, set: run }).set).toBe(XP.perSet * (XP.runSetEquivalent + 10 * CARDIO.xpSetsPerMinute))
  })
  it('längeres Cardio bringt mehr, Aufteilen nichts extra', () => {
    const cardio = (min: number) => set({ weightKg: 0, reps: 0, durationSec: min * 60 })
    const xp = (min: number, before: SetRecord[] = []) => computeSetXp({ ...base, set: cardio(min) as SetRecord, workoutSets: before }).set
    expect(xp(120)).toBeGreaterThan(xp(60))
    expect(xp(180)).toBeLessThan(xp(20) * 2.5)
    expect(Math.abs(xp(60) + xp(60, [cardio(60) as SetRecord]) - xp(120))).toBeLessThanOrEqual(1)
  })
  it('Rekord-Bonus nur einmal pro Übung und höchstens dreimal pro Workout', () => {
    const pr = (workoutSets: SetRecord[]) => computeSetXp({ ...base, workoutSets, hasPr: true, set: set({}) }).pr
    expect(pr([])).toBe(XP.personalRecord)
    expect(pr([set({ prs: ['weight'] })])).toBe(0)
    expect(pr(['a', 'b', 'c'].map((exerciseId) => set({ exerciseId, prs: ['reps'] })))).toBe(0)
  })
  it('Streak-Bonus ist gedeckelt', () => {
    expect(streakMultiplier(6)).toBe(1)
    expect(streakMultiplier(14)).toBeCloseTo(1.02)
    expect(streakMultiplier(999)).toBeCloseTo(1.1)
  })
  it('Mini-Workouts zählen nicht', () => {
    expect(workoutCounts([set({}), set({})])).toBe(false)
    expect(workoutCounts([set({}), set({}), set({})])).toBe(true)
    expect(workoutCounts([set({ distanceKm: 3, durationSec: 1200 })])).toBe(true)
  })
  it('Comeback gilt für 3 Workouts nach langer Pause', () => {
    expect(isComeback([1, 3], 20, 4)).toBe(true)
    expect(isComeback([1, 20, 22], 24, 4)).toBe(true)
    expect(isComeback([1, 20, 22, 24], 26, 4)).toBe(false)
    expect(isComeback([], 26, 4)).toBe(false)
    expect(isComeback([1], 13, 1)).toBe(false)
  })
})

describe('Rekorde', () => {
  const old = [set({ workoutId: 9, weightKg: 100, reps: 5 })]
  const types = (p: Partial<SetRecord>, prev = old) => detectPRs(prev, set(p)).map((x) => x.type)
  it('erstes Workout setzt nur Vergleichswerte', () => {
    expect(types({ weightKg: 200 }, [])).toEqual([])
    expect(types({ weightKg: 200 }, [set({})])).toEqual([])
  })
  it('erkennt Gewicht, 1RM und Wiederholungen', () => {
    expect(types({ weightKg: 102.5, reps: 1 })).toEqual(['weight'])
    expect(types({ weightKg: 102.5, reps: 5 })).toEqual(['weight', 'oneRm'])
    expect(types({ reps: 6 })).toEqual(['oneRm', 'reps'])
    expect(types({ reps: 5 })).toEqual([])
  })
  it('kein Rekord mit Spielgewicht, beim Aufwärmen oder als 1RM bei Körpergewicht', () => {
    expect(types({ weightKg: 20, reps: 40 })).toEqual([])
    expect(types({ weightKg: 150, warmup: true })).toEqual([])
    expect(detectPRs(old, set({ reps: 6 }), false).map((x) => x.type)).toEqual(['reps'])
  })
  it('Läufe: Distanz und Pace', () => {
    const run = (km: number, min: number, workoutId = 1) => set({ workoutId, weightKg: 0, reps: 0, distanceKm: km, durationSec: min * 60 })
    expect(types(run(6, 40) as SetRecord, [run(5, 30, 9)])).toEqual(['distance'])
    expect(types(run(5, 28) as SetRecord, [run(5, 30, 9)])).toEqual(['pace'])
    expect(types(run(1, 4) as SetRecord, [run(5, 30, 9)])).toEqual([])
  })
  it('Seltenheit nach Verbesserung', () => {
    expect(prRarity({ type: 'weight', value: 101, previous: 100 })).toBe('Selten')
    expect(prRarity({ type: 'weight', value: 102.5, previous: 100 })).toBe('Episch')
    expect(prRarity({ type: 'weight', value: 110, previous: 100 })).toBe('Legendär')
  })
})

describe('Streak', () => {
  const mo = weekStart(dayNumber(new Date(2026, 5, 10)))
  const plan: PlanEntry[] = [{ day: mo - 100, trainingDays: [0, 2, 4] }]
  const s = (days: number[], today: number, p = plan) => computeStreak(p, days.map((d) => mo + d), mo + today)

  it('Datumsrechnung: Montag = 0', () => {
    expect(weekdayOf(dayNumber(new Date(2024, 0, 1)))).toBe(0)
  })
  it('Ruhetage zählen mit, heutiges offenes Training noch nicht', () => {
    expect(s([0], 0).days).toBe(1)
    expect(s([0], 1).days).toBe(2)
    expect(s([0], 2)).toMatchObject({ days: 2, toCatchUp: 0 })
    expect(s([0, 2], 2).days).toBe(3)
  })
  it('verpasste Einheit kann in derselben Woche nachgeholt werden', () => {
    expect(s([0], 3)).toMatchObject({ days: 4, toCatchUp: 1 })
    expect(s([0, 3, 4], 7)).toMatchObject({ days: 7, toCatchUp: 0, freezes: 1 })
  })
  it('Freeze springt ein, danach bricht die Streak', () => {
    expect(s([0, 2], 8)).toMatchObject({ freezes: 0, toCatchUp: 1, days: 9 })
    const broken = s([0], 7)
    expect(broken.days).toBe(0)
    expect(broken.best).toBe(1)
    expect(broken.freezes).toBe(1)
  })
  it('zwei vollständige Wochen bringen einen Freeze', () => {
    expect(s([0, 2, 4, 7, 9, 11], 14).freezes).toBe(2)
  })
  it('Tage vor dem ersten Workout zählen nicht als verpasst', () => {
    expect(s([4], 7)).toMatchObject({ freezes: 1, days: 3 })
  })
  it('Planänderung wirkt nicht rückwirkend', () => {
    const changed = [...plan, { day: mo + 7, trainingDays: [0, 1, 2, 3, 4, 5, 6] }]
    expect(s([0, 2, 4], 7, changed)).toMatchObject({ days: 7, freezes: 1 })
  })
})

describe('Satzvorschlag', () => {
  it('erst Wiederholungen, dann Gewicht', () => {
    expect(suggestNext([{ weightKg: 80, reps: 8 }, { weightKg: 80, reps: 7 }], 'compound', 'muscle', 2.5)).toEqual({ weightKg: 80, reps: 8, kind: 'more-reps' })
    expect(suggestNext([{ weightKg: 80, reps: 10 }, { weightKg: 80, reps: 10 }], 'compound', 'muscle', 2.5)).toEqual({ weightKg: 82.5, reps: 6, kind: 'more-weight' })
    expect(suggestNext([], 'compound', 'muscle', 2.5)).toBeNull()
  })
})
