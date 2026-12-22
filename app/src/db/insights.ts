import { useLiveQuery } from 'dexie-react-hooks'
import { DELOAD } from '../config/balance'
import { getExercise } from '../config/exercises'
import { exerciseSeries, metricFor, weeklySeries, type WeekPoint } from '../game/charts'
import { deloadAdvice, type DeloadAdvice } from '../game/deload'
import { periodOf, previousPeriod } from '../game/review'
import { weeklyVolume, type GroupVolume } from '../game/volume'
import { dayNumber } from '../lib/date'
import type { AppDB } from './db'
import type { Goal } from './types'
import { db as appDb } from './db'
import { loadHistory } from './history'

export async function loadWeeks(db: AppDB, today: number, weeks: number): Promise<WeekPoint[]> {
  return weeklySeries(await loadHistory(db), today, weeks)
}

/** Deload-Vorschlag aus Wochenverlauf und Grundübungen. */
export async function loadDeload(db: AppDB, today: number): Promise<DeloadAdvice> {
  const weeks = await loadWeeks(db, today, DELOAD.weeksBeforeHint + 1)
  const counted = new Set((await db.workouts.toArray()).filter((w) => w.counted).map((w) => w.id))
  const sets = (await db.sets.toArray()).filter((s) => counted.has(s.workoutId))
  const byEx = new Map<string, typeof sets>()
  for (const s of sets) (byEx.get(s.exerciseId) ?? byEx.set(s.exerciseId, []).get(s.exerciseId)!).push(s)
  const lifts: Record<string, number[]> = {}
  for (const [id, list] of byEx) {
    if (getExercise(id).type !== 'compound' || metricFor(id) !== 'oneRm') continue
    lifts[id] = exerciseSeries(list, 'oneRm').map((p) => p.value)
  }
  const profile = await db.profile.get('main')
  return deloadAdvice({ weeks, lifts, today, snoozedUntil: profile?.deloadSnoozeDay })
}

export const snoozeDeload = (db: AppDB, today: number) =>
  db.profile.update('main', { deloadSnoozeDay: today + DELOAD.snoozeDays })

export function useDeload(today: number): DeloadAdvice | undefined {
  return useLiveQuery(() => loadDeload(appDb, today), [today])
}

/** Harte Sätze je Muskelgruppe: diese und letzte Woche. */
export function useMuscleVolume(goal: Goal): { now: GroupVolume[]; before: GroupVolume[] } | undefined {
  return useLiveQuery(async () => {
    const sets = await appDb.sets.toArray()
    const week = periodOf('week', dayNumber(Date.now()))
    const prev = previousPeriod(week)
    return { now: weeklyVolume(sets, week.start, week.end, goal), before: weeklyVolume(sets, prev.start, prev.end, goal) }
  }, [goal])
}

export function useWeeks(count: number): WeekPoint[] | undefined {
  return useLiveQuery(() => loadWeeks(appDb, dayNumber(Date.now()), count), [count])
}

export interface TrainedExercise {
  id: string
  sets: number
  last: number
}

/** Übungen mit Verlauf (nur gezählte Workouts), zuletzt trainierte zuerst. */
export function useTrainedExercises(): TrainedExercise[] | undefined {
  return useLiveQuery(async () => {
    const sets = (await appDb.sets.toArray()).filter((s) => !s.warmup)
    const map = new Map<string, TrainedExercise>()
    for (const s of sets) {
      const cur = map.get(s.exerciseId) ?? { id: s.exerciseId, sets: 0, last: 0 }
      cur.sets += 1
      cur.last = Math.max(cur.last, s.loggedAt)
      map.set(s.exerciseId, cur)
    }
    return [...map.values()].sort((a, b) => b.last - a.last)
  }, [])
}
