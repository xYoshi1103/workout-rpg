import {
  BOSS_START, BOSSES, QUEST_ADAPTIVE, QUEST_START, RUN_KG_PER_KM, SESSION_FACTORS, perSessionScale,
  weeklyScale,
} from '../config/balance'
import type { QuestKind } from '../db/types'
import { weekStart } from '../lib/date'

/** Ein gezähltes Workout in verdichteter Form. `day` = Kalendertag (siehe lib/date). */
export interface HistoryWorkout {
  day: number
  session: string
  volumeKg: number
  km: number
  /** Cardio an Geräten, umgerechnet in Laufkilometer */
  machineKm?: number
  /** Genug Sätze bzw. Laufzeit, um zu zählen */
  counted: boolean
}

export type QuestUnit = 'volume' | 'km' | 'workouts' | 'count'

export interface Quest {
  id: string
  kind: QuestKind
  title: string
  unit: QuestUnit
  target: number
  progress: number
  reward: number
  done: boolean
}

export interface QuestContext {
  today: number
  /** Geplante Einheit heute, falls Trainingstag */
  plannedSession: string | null
  daysPerWeek: number
  focus: 'gym' | 'run' | 'both'
  history: readonly HistoryWorkout[]
}

/** Gemeinsame Last für Wochenziel und Boss: Gewicht plus Laufkilometer in kg-Äquivalent. */
export const loadKg = (w: Pick<HistoryWorkout, 'volumeKg' | 'km' | 'machineKm'>) => w.volumeKg + (w.km + (w.machineKm ?? 0)) * RUN_KG_PER_KM
export const isRunSession = (s: string) => s === 'Lauf'

const monthKey = (day: number) => {
  const d = new Date(day * 86400000)
  return d.getUTCFullYear() * 12 + d.getUTCMonth()
}
const monthId = (day: number) => {
  const d = new Date(day * 86400000)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}
export const monthStartDay = (day: number) => {
  const d = new Date(day * 86400000)
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 86400000)
}
export const daysInMonth = (day: number) => {
  const d = new Date(day * 86400000)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
}

const floorAt = (target: number, start: number) => Math.max(target, start * QUEST_ADAPTIVE.floorShare)

/** Gezählte Workouts der letzten 28 Tage vor `before`. */
function lookback(h: readonly HistoryWorkout[], before: number) {
  return h.filter((w) => w.counted && w.day < before && w.day >= before - QUEST_ADAPTIVE.lookbackDays)
}
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1)

/** Ziel der Tages-Quest für eine Einheit. Basis: Schnitt dieser Einheit der letzten 4 Wochen plus Aufschlag. */
export function dailyTarget(session: string, h: readonly HistoryWorkout[], day: number): { unit: QuestUnit; target: number } {
  const run = isRunSession(session)
  const start = run ? QUEST_START.dailyRunKm : QUEST_START.dailyVolumeKg * (SESSION_FACTORS[session] ?? 1)
  const recent = lookback(h, day)
  const same = recent.filter((w) => w.session === session)
  if (recent.length < QUEST_ADAPTIVE.minWorkouts || same.length < QUEST_ADAPTIVE.minSameSession) {
    return { unit: run ? 'km' : 'volume', target: start }
  }
  const value = avg(same.map((w) => (run ? w.km : w.volumeKg))) * QUEST_ADAPTIVE.dailyGrowth
  return { unit: run ? 'km' : 'volume', target: floorAt(value, start) }
}

/** Last pro Einheit im Schnitt, oder null bei zu wenig Daten (dann gelten Startwerte). */
function sessionLoadAvg(h: readonly HistoryWorkout[], before: number): number | null {
  const recent = lookback(h, before)
  return recent.length < QUEST_ADAPTIVE.minWorkouts ? null : avg(recent.map(loadKg))
}

export function weeklyLoadTarget(h: readonly HistoryWorkout[], weekStartDay: number, daysPerWeek: number): number {
  const start = QUEST_START.dailyVolumeKg * daysPerWeek
  const a = sessionLoadAvg(h, weekStartDay)
  return a === null ? start : floorAt(a * daysPerWeek * QUEST_ADAPTIVE.weeklyGrowth, start)
}

export function bossTarget(h: readonly HistoryWorkout[], monthStart: number, daysPerWeek: number): number {
  const start = BOSS_START.monthlyVolumeKg * weeklyScale(daysPerWeek)
  const a = sessionLoadAvg(h, monthStart)
  if (a === null) return start
  const sessions = (daysPerWeek * daysInMonth(monthStart)) / 7
  return floorAt(a * sessions * QUEST_ADAPTIVE.bossGrowth, start)
}

export const bossName = (day: number) => BOSSES[((monthKey(day) % BOSSES.length) + BOSSES.length) % BOSSES.length]

export interface Boss {
  id: string
  /** Kalendermonat, 0 = Januar */
  month: number
  /** Fortlaufende Nummer des Monats (Jahr * 12 + Monat) */
  index: number
  name: string
  hp: number
  dealt: number
  /** Verbleibende Lebenspunkte in Prozent (0 bis 100) */
  hpPercent: number
  daysLeft: number
  defeated: boolean
  reward: number
}

export function bossState(ctx: QuestContext): Boss {
  const ms = monthStartDay(ctx.today)
  const hp = bossTarget(ctx.history, ms, ctx.daysPerWeek)
  const dealt = ctx.history.filter((w) => w.day >= ms && w.day < ms + daysInMonth(ms)).reduce((a, w) => a + loadKg(w), 0)
  return {
    id: `boss:${monthId(ms)}`,
    month: monthKey(ms) % 12,
    index: monthKey(ms),
    name: bossName(ms),
    hp,
    dealt,
    hpPercent: Math.max(0, Math.round((1 - dealt / hp) * 100)),
    daysLeft: ms + daysInMonth(ms) - 1 - ctx.today,
    defeated: dealt >= hp,
    reward: QUEST_START.bossRewardXp,
  }
}

/** Angezeigte Lebenspunkte: 0 erst beim Sieg, vorher mindestens 1. */
export const bossLeft = (b: Pick<Boss, 'hpPercent' | 'defeated'>) => (b.defeated ? 0 : Math.max(1, b.hpPercent))

/** Alle aktuellen Quests (Tag, Woche, Monat). Boss: siehe bossState. */
export function buildQuests(ctx: QuestContext): Quest[] {
  const out: Quest[] = []
  const { today, history: h, daysPerWeek } = ctx
  const todays = h.filter((w) => w.day === today)
  const session = todays.find((w) => w.counted)?.session ?? todays[0]?.session ?? ctx.plannedSession

  if (session) {
    const { unit, target } = dailyTarget(session, h, today)
    const progress = todays.reduce((a, w) => a + (unit === 'km' ? w.km : w.volumeKg), 0)
    out.push({
      id: `daily:${today}`, kind: 'daily', unit, target, progress, done: progress >= target,
      title: `${unit === 'km' ? 'Laufe' : 'Hebe'} {target}`,
      reward: Math.round(QUEST_START.dailyRewardXp * perSessionScale(daysPerWeek)),
    })
  }

  const ws = weekStart(today)
  const week = h.filter((w) => w.day >= ws && w.day < ws + 7)
  const weekWorkouts = week.filter((w) => w.counted).length
  const weekLoad = week.reduce((a, w) => a + loadKg(w), 0)
  const runOnly = ctx.focus === 'run'
  const loadTarget = weeklyLoadTarget(h, ws, daysPerWeek)
  const runTarget = QUEST_START.dailyRunKm * daysPerWeek
  const weekKm = week.reduce((a, w) => a + w.km, 0)
  out.push(
    {
      id: `weekly-plan:${ws}`, kind: 'weekly', unit: 'workouts', target: daysPerWeek, progress: weekWorkouts,
      done: weekWorkouts >= daysPerWeek, title: 'Plan erfüllen: {target}', reward: QUEST_START.weeklyRewardXp,
    },
    runOnly
      ? {
          id: `weekly-load:${ws}`, kind: 'weekly', unit: 'km', target: runTarget, progress: weekKm,
          done: weekKm >= runTarget, title: 'Wochendistanz: {target}', reward: QUEST_START.weeklyRewardXp,
        }
      : {
          id: `weekly-load:${ws}`, kind: 'weekly', unit: 'volume', target: loadTarget, progress: weekLoad,
          done: weekLoad >= loadTarget, title: 'Wochenlast: {target}', reward: QUEST_START.weeklyRewardXp,
        },
  )

  const ms = monthStartDay(today)
  const planned = Math.max(1, Math.round(((daysPerWeek * daysInMonth(ms)) / 7) * QUEST_ADAPTIVE.monthlyShare))
  const monthWorkouts = h.filter((w) => w.counted && w.day >= ms && w.day < ms + daysInMonth(ms)).length
  out.push({
    id: `monthly:${monthId(ms)}`, kind: 'monthly', unit: 'workouts', target: planned, progress: monthWorkouts,
    done: monthWorkouts >= planned, title: 'Dranbleiben: {target} diesen Monat', reward: QUEST_START.monthlyRewardXp,
  })
  return out
}

/** Zum Verbuchen: erledigte Quests inkl. Boss. Aufrufer filtert bereits verbuchte IDs. */
export function completedQuests(ctx: QuestContext): Quest[] {
  const done = buildQuests(ctx).filter((q) => q.done)
  const boss = bossState(ctx)
  if (boss.defeated) {
    done.push({
      id: boss.id, kind: 'boss', title: `${boss.name} besiegt`, unit: 'volume', target: boss.hp, progress: boss.dealt,
      reward: boss.reward, done: true,
    })
  }
  return done
}
