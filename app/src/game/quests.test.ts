import { describe, expect, it } from 'vitest'
import { BOSS_START, QUEST_ADAPTIVE, QUEST_START, RUN_KG_PER_KM, SESSION_FACTORS, weeklyScale } from '../config/balance'
import { BOSSES } from '../config/balance'
import { MONTH_BOSS_LOOK, monthBossImageId } from '../config/bosses'
import { bossLeft } from './quests'
import { ACHIEVEMENTS, FAMILIES } from '../config/achievements'
import { dayNumber } from '../lib/date'
import { almostThere, emptyMetrics, newlyUnlocked } from './achievements'
import { rankForLevel } from './level'
import {
  type HistoryWorkout, type QuestContext, bossState, buildQuests, completedQuests, dailyTarget, weeklyLoadTarget,
} from './quests'
import { disciplinePoints, setStatPoints, statValue, statValueExact } from './stats'

const today = dayNumber(new Date(2026, 5, 17)) // Mittwoch
const w = (daysAgo: number, p: Partial<HistoryWorkout> = {}): HistoryWorkout => ({
  day: today - daysAgo, session: 'Push', volumeKg: 10000, km: 0, counted: true, ...p,
})
const ctx = (history: HistoryWorkout[], p: Partial<QuestContext> = {}): QuestContext => ({
  today, plannedSession: 'Push', daysPerWeek: 4, focus: 'gym', history, ...p,
})
const many = (n: number, p: Partial<HistoryWorkout> = {}) => Array.from({ length: n }, (_, i) => w(2 + i * 2, p))

describe('Tages-Quest', () => {
  it('Startwerte, solange zu wenig Verlauf da ist', () => {
    expect(dailyTarget('Push', [], today).target).toBe(QUEST_START.dailyVolumeKg * SESSION_FACTORS.Push)
    expect(dailyTarget('Push', many(3), today).target).toBe(QUEST_START.dailyVolumeKg * SESSION_FACTORS.Push)
  })
  it('Beintag hat ein anderes Ziel als Pushtag', () => {
    expect(dailyTarget('Beine', [], today).target).toBeGreaterThan(dailyTarget('Push', [], today).target)
    expect(dailyTarget('Lauf', [], today)).toEqual({ unit: 'km', target: QUEST_START.dailyRunKm })
  })
  it('adaptiv: Schnitt der gleichen Einheit plus 10 %', () => {
    expect(dailyTarget('Push', many(6), today).target).toBeCloseTo(11000)
  })
  it('nur Einheiten der letzten 28 Tage zählen, andere Einheiten nicht', () => {
    const h = [...many(6, { session: 'Pull', volumeKg: 20000 }), w(1), w(3)]
    expect(dailyTarget('Push', h, today).target).toBeCloseTo(11000)
    expect(dailyTarget('Push', [...many(6), w(40, { volumeKg: 99999 })], today).target).toBeCloseTo(11000)
  })
  it('fällt nach schwacher Zeit nie unter den halben Startwert', () => {
    const t = dailyTarget('Push', many(6, { volumeKg: 500 }), today).target
    expect(t).toBe(QUEST_START.dailyVolumeKg * SESSION_FACTORS.Push * QUEST_ADAPTIVE.floorShare)
  })
  it('Heutiges Training zählt zum Fortschritt, auch an freien Tagen', () => {
    const q = buildQuests(ctx([w(0, { volumeKg: 3000 })], { plannedSession: null })).find((x) => x.kind === 'daily')!
    expect(q.progress).toBe(3000)
    expect(buildQuests(ctx([], { plannedSession: null })).some((x) => x.kind === 'daily')).toBe(false)
  })
})

describe('Wochen-Ziele passen sich den Trainingstagen an', () => {
  const h = many(8)
  it('Wochenlast skaliert mit den Tagen', () => {
    const ws = today - 2
    expect(weeklyLoadTarget(h, ws, 2) * 2).toBeCloseTo(weeklyLoadTarget(h, ws, 4))
  })
  it('Plan-Quest verlangt genau die eingestellten Tage, nie mehr', () => {
    for (const d of [1, 3, 6]) {
      const q = buildQuests(ctx([], { daysPerWeek: d })).find((x) => x.id.startsWith('weekly-plan'))!
      expect(q.target).toBe(d)
    }
  })
  it('Fokus Laufen bekommt eine Distanz-Wochenquest', () => {
    const q = buildQuests(ctx([], { focus: 'run' })).find((x) => x.id.startsWith('weekly-load'))!
    expect(q.unit).toBe('km')
  })
  it('Monats-Quest verlangt nur 80 % der geplanten Einheiten', () => {
    const q = buildQuests(ctx([], { daysPerWeek: 4 })).find((x) => x.kind === 'monthly')!
    expect(q.target).toBe(Math.round(((4 * 30) / 7) * QUEST_ADAPTIVE.monthlyShare))
  })
  it('Belohnung je Einheit wird gegenläufig skaliert', () => {
    const r = (d: number) => buildQuests(ctx([], { daysPerWeek: d })).find((x) => x.kind === 'daily')!.reward * d
    expect(Math.abs(r(2) - r(6))).toBeLessThanOrEqual(6)
  })
})

describe('Boss', () => {
  it('Start-HP skalieren mit den Trainingstagen', () => {
    expect(bossState(ctx([], { daysPerWeek: 2 })).hp).toBe(BOSS_START.monthlyVolumeKg * weeklyScale(2))
  })
  it('Läufe zählen als Last', () => {
    const b = bossState(ctx([w(1, { volumeKg: 0, km: 5 })]))
    expect(b.dealt).toBe(5 * RUN_KG_PER_KM)
  })
  it('HP sinken, nur der laufende Monat zählt, Sieg bei 0', () => {
    const b = bossState(ctx([w(1, { volumeKg: 72500 }), w(40, { volumeKg: 99999 })]))
    expect(b.hpPercent).toBe(50)
    expect(b.defeated).toBe(false)
    const win = bossState(ctx([w(1, { volumeKg: 150000 })]))
    expect(win).toMatchObject({ defeated: true, hpPercent: 0 })
    expect(completedQuests(ctx([w(1, { volumeKg: 150000 })])).some((q) => q.kind === 'boss')).toBe(true)
  })
  it('Boss-Ziel bleibt erreichbar: bei planmäßigem Training genau erfüllt', () => {
    const month = Array.from({ length: 18 }, (_, i) => w(i + 1, { volumeKg: 8000, day: today - 40 - i * 1 }))
    const hp = bossState(ctx(month)).hp
    expect(hp).toBeCloseTo(8000 * ((4 * 30) / 7), -2)
  })
})

describe('Stats', () => {
  it('jede Übung füttert andere Werte', () => {
    expect(setStatPoints({ exerciseId: 'bankdruecken', reps: 8, warmup: false }, 100)).toMatchObject({ kraft: 100, ausdauer: 0 })
    expect(setStatPoints({ exerciseId: 'lauf', reps: 0, warmup: false, distanceKm: 5 }, 100)).toMatchObject({ ausdauer: 100, kraft: 0 })
    expect(setStatPoints({ exerciseId: 'mob-huefte', reps: 30, warmup: false }, 100)).toMatchObject({ beweglichkeit: 100, ausdauer: 0 })
    expect(setStatPoints({ exerciseId: 'seitheben', reps: 20, warmup: false }, 100)).toMatchObject({ kraft: 70, ausdauer: 25 })
    expect(setStatPoints({ exerciseId: 'bankdruecken', reps: 8, warmup: true }, 100).kraft).toBe(0)
  })
  it('abnehmender Ertrag, nie über 99', () => {
    expect(statValue('kraft', 0)).toBe(0)
    expect(statValueExact('kraft', 1e9)).toBeLessThan(99.0001)
    expect(statValue('kraft', 240000)).toBeGreaterThan(statValue('kraft', 120000))
  })
  it('steiler Start: erste Woche sichtbar, erster Monat ca. 13, erstes Jahr ca. 55, nie zu schnell', () => {
    // ca. 400 Satz-XP pro Einheit, 4 Einheiten pro Woche
    expect(statValueExact('kraft', 1600)).toBeGreaterThan(4)
    expect(statValueExact('kraft', 6400)).toBeGreaterThan(10)
    expect(statValueExact('kraft', 6400)).toBeLessThan(18)
    expect(statValueExact('kraft', 80000)).toBeGreaterThan(45)
    expect(statValueExact('kraft', 80000)).toBeLessThan(65)
    expect(statValueExact('kraft', 240000)).toBeLessThan(90)
  })
  it('ein einzelnes Workout bewegt die Anzeige sichtbar (eine Nachkommastelle)', () => {
    expect(statValue('kraft', 120)).toBeGreaterThanOrEqual(0.6)
  })
  it('Disziplin aus Workouts, Quests und Streak', () => {
    expect(disciplinePoints(10, 5, 7)).toBe(10 * 40 + 5 * 30 + 7 * 4)
  })
})

describe('Abzeichen', () => {
  it('IDs sind eindeutig, Schwellen steigen je Messgröße', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length)
    const by = new Map<string, number>()
    for (const a of ACHIEVEMENTS) {
      expect(a.threshold).toBeGreaterThan(by.get(a.metric) ?? 0)
      by.set(a.metric, a.threshold)
    }
  })
  it('schaltet nur Neues frei', () => {
    const m = { ...emptyMetrics(), workouts: 10 }
    expect(newlyUnlocked(m, new Set()).map((a) => a.id)).toEqual(['w1', 'w10'])
    expect(newlyUnlocked(m, new Set(['w1'])).map((a) => a.id)).toEqual(['w10'])
  })
  it('"Fast geschafft" ab 85 %', () => {
    expect(almostThere({ ...emptyMetrics(), workouts: 9 }, new Set(['w1']))?.def.id).toBe('w10')
    expect(almostThere({ ...emptyMetrics(), workouts: 5 }, new Set(['w1']))).toBeNull()
  })
})

describe('Rangstufen', () => {
  it('eigener Look pro Rang', () => {
    expect(rankForLevel(9)).toMatchObject({ index: 0, title: 'Steinklopfer' })
    expect(rankForLevel(10)).toMatchObject({ index: 1, title: 'Redstone-Tüftler' })
    expect(new Set([1, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((l) => rankForLevel(l).color)).size).toBe(10)
  })
})

describe('Abzeichen-Bilder', () => {
  it('jedes Abzeichen hat ein Bild und steht in einer Reihe', () => {
    const files = Object.keys(import.meta.glob('../../public/abzeichen/*.webp'))
    const rows = new Set(FAMILIES.map((f) => f.metric))
    for (const d of ACHIEVEMENTS) {
      expect(files.some((f) => f.endsWith(`/${d.id}.webp`)), d.id).toBe(true)
      expect(!!d.hidden || rows.has(d.metric), d.id).toBe(true)
    }
  })
})

describe('Monats-Boss-Bilder', () => {
  it('jeder Monat hat Namen, Farbe und beide Bilder', () => {
    const files = Object.keys(import.meta.glob('../../public/bosse/*.webp'))
    expect(BOSSES.length).toBe(12)
    expect(MONTH_BOSS_LOOK.length).toBe(12)
    for (let m = 0; m < 12; m++) for (const d of [0, 1]) expect(files.some((f) => f.endsWith(`/${monthBossImageId(m)}-${d}.webp`)), `${m}-${d}`).toBe(true)
  })
  it('zeigt 0 Leben erst beim Sieg', () => {
    expect(bossLeft({ hpPercent: 0, defeated: false })).toBe(1)
    expect(bossLeft({ hpPercent: 0, defeated: true })).toBe(0)
    expect(bossLeft({ hpPercent: 40, defeated: false })).toBe(40)
  })
})

