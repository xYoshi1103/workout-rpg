import { useLiveQuery } from 'dexie-react-hooks'
import { setVolume, isEndurance, machineKm } from '../game/strength'
import { type Metrics, emptyMetrics } from '../game/achievements'
import { levelFromXp } from '../game/level'
import { bonusFreezes, rewardRank } from '../game/rewards'
import { bossState, type Boss, type HistoryWorkout, type Quest, type QuestContext, buildQuests } from '../game/quests'
import { disciplinePoints, emptyPoints, setStatPoints, type StatPoints } from '../game/stats'
import { computeStreak, type StreakInfo } from '../game/streak'
import { workoutCounts } from '../game/xp'
import { dateOfDay, dayNumber, weekStart } from '../lib/date'
import { plannedSessionFor } from '../game/plan'
import type { AppDB } from './db'
import { db as appDb } from './db'
import { DEFAULT_SETTINGS } from './settings-defaults'
import type { SetRecord } from './types'

/** Streak für diese Trainingstage, inklusive Rang-Freezes und gefundener Freezes. */
export async function loadStreak(db: AppDB, workoutDays: readonly number[], today: number): Promise<StreakInfo> {
  const plan = await db.planHistory.orderBy('day').toArray()
  const p = await db.profile.get('main')
  const bonus = bonusFreezes(rewardRank(levelFromXp(p?.xp ?? 0).level, p?.prestige))
  const grants = (await db.unlocks.where('item').equals('freeze').toArray()).map((x) => dayNumber(x.at)).filter((d) => d <= today)
  return computeStreak(plan, [...workoutDays].sort((a, b) => a - b), today, bonus, grants)
}

/** Verdichtet alle Workouts. Laufende Workouts zählen live mit (für Fortschrittsbalken). */
export async function loadHistory(db: AppDB): Promise<HistoryWorkout[]> {
  const workouts = await db.workouts.orderBy('startedAt').toArray()
  const sets = await db.sets.toArray()
  const by = new Map<number, SetRecord[]>()
  for (const s of sets) (by.get(s.workoutId) ?? by.set(s.workoutId, []).get(s.workoutId)!).push(s)
  return workouts.map((w) => {
    const own = (by.get(w.id!) ?? []).filter((s) => !s.warmup)
    return {
      day: dayNumber(w.startedAt),
      session: w.session,
      volumeKg: own.filter((s) => !s.distanceKm).reduce((a, s) => a + setVolume(s.weightKg, s.reps), 0),
      km: own.reduce((a, s) => a + (s.distanceKm ?? 0), 0),
      machineKm: own.reduce((a, s) => a + machineKm(s), 0),
      counted: w.counted ?? workoutCounts(own),
    }
  })
}

export async function questContext(db: AppDB, today: number, history?: HistoryWorkout[]): Promise<QuestContext> {
  const s = { ...DEFAULT_SETTINGS, ...(await db.settings.get('main')) }
  const planned = plannedSessionFor(dateOfDay(today), s)
  return {
    today,
    plannedSession: planned.session,
    daysPerWeek: s.trainingDays.length,
    focus: s.focus,
    history: history ?? (await loadHistory(db)),
  }
}

export interface Snapshot {
  quests: Quest[]
  boss: Boss
}

export function useQuestSnapshot(today: number): Snapshot | undefined {
  return useLiveQuery(async () => {
    const ctx = await questContext(appDb, today)
    return { quests: buildQuests(ctx), boss: bossState(ctx) }
  }, [today])
}

/** Stat-Punkte insgesamt (und optional nur diejenigen eines Workouts). */
export async function loadStatPoints(db: AppDB, onlyWorkoutId?: number): Promise<StatPoints> {
  const pts = emptyPoints()
  const entries = (await db.xpLog.where('setId').above(0).toArray()).filter((e) => e.source === 'set')
  const sets = new Map((await db.sets.toArray()).map((s) => [s.id!, s]))
  for (const e of entries) {
    const set = sets.get(e.setId!)
    if (!set || (onlyWorkoutId != null && set.workoutId !== onlyWorkoutId)) continue
    const p = setStatPoints(set, e.amount)
    for (const k of Object.keys(p) as (keyof StatPoints)[]) pts[k] += p[k]
  }
  if (onlyWorkoutId == null) {
    const workouts = (await db.workouts.toArray()).filter((w) => w.counted)
    const streak = await loadStreak(db, workouts.map((w) => dayNumber(w.startedAt)), dayNumber(Date.now()))
    pts.disziplin = disciplinePoints(workouts.length, await db.questLog.count(), streak.best)
  } else {
    const w = await db.workouts.get(onlyWorkoutId)
    const quests = await db.questLog.where('workoutId').equals(onlyWorkoutId).count()
    pts.disziplin = disciplinePoints(w?.counted ? 1 : 0, quests, 0)
  }
  return pts
}

export function useStatPoints(): StatPoints | undefined {
  return useLiveQuery(() => loadStatPoints(appDb), [])
}

export async function loadMetrics(db: AppDB): Promise<Metrics> {
  const m = emptyMetrics()
  const workouts = (await db.workouts.toArray()).filter((w) => w.counted)
  const sets = (await db.sets.toArray()).filter((s) => !s.warmup)
  const counted = new Set(workouts.map((w) => w.id))
  const mine = sets.filter((s) => counted.has(s.workoutId))
  m.workouts = workouts.length
  m.sets = mine.filter((s) => !isEndurance(s)).length
  m.volumeKg = mine.filter((s) => !s.distanceKm).reduce((a, s) => a + setVolume(s.weightKg, s.reps), 0)
  m.km = mine.reduce((a, s) => a + (s.distanceKm ?? 0), 0)
  m.prs = mine.filter((s) => s.prs?.length).length
  m.exercises = new Set(mine.map((s) => s.exerciseId)).size
  m.weeks = new Set(workouts.map((w) => weekStart(dayNumber(w.startedAt)))).size
  m.comebacks = workouts.filter((w) => (w.comebackMult ?? 1) > 1).length
  const log = await db.questLog.toArray()
  m.quests = log.filter((q) => q.kind !== 'boss').length
  m.bosses = log.filter((q) => q.kind === 'boss').length
  m.streakBest = (await loadStreak(db, workouts.map((w) => dayNumber(w.startedAt)), dayNumber(Date.now()))).best
  const unlocks = await db.unlocks.toArray()
  m.seasons = unlocks.filter((x) => x.item.startsWith('badge:')).length
  m.finds = unlocks.filter((x) => x.id.startsWith('drop:')).length
  const hour = (w: { startedAt: number }) => new Date(w.startedAt).getHours()
  m.early = workouts.filter((w) => hour(w) < 7).length
  m.night = workouts.filter((w) => hour(w) >= 22).length
  const profile = await db.profile.get('main')
  m.level = levelFromXp(profile?.xp ?? 0).level
  m.prestige = profile?.prestige ?? 0
  return m
}

export function useMetrics(): { metrics: Metrics; unlocked: Set<string> } | undefined {
  return useLiveQuery(async () => ({
    metrics: await loadMetrics(appDb),
    unlocked: new Set((await appDb.achievements.toArray()).map((a) => a.id)),
  }), [])
}
