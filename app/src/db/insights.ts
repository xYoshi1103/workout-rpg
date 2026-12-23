import { useLiveQuery } from 'dexie-react-hooks'
import { DELOAD, PR } from '../config/balance'
import { STANDARDS } from '../config/standards'
import { epley1RM } from '../game/strength'
import { getExercise } from '../config/exercises'
import { exerciseSeries, metricFor, weeklySeries, type WeekPoint } from '../game/charts'
import { deloadAdvice, inDeload, type DeloadAdvice } from '../game/deload'
import { detectStall } from '../game/suggest'
import { periodOf, previousPeriod } from '../game/review'
import { weeklyVolume, type GroupVolume } from '../game/volume'
import { dayNumber } from '../lib/date'
import type { AppDB } from './db'
import type { Goal } from './types'
import { db as appDb } from './db'
import { loadHistory } from './history'
import { activeRun } from './run'

export async function loadWeeks(db: AppDB, today: number, weeks: number): Promise<WeekPoint[]> {
  return weeklySeries(await loadHistory(db), today, weeks)
}

/** Deload-Vorschlag aus Wochenverlauf und Grundübungen. */
export async function loadDeload(db: AppDB, today: number): Promise<DeloadAdvice> {
  const weeks = await loadWeeks(db, today, DELOAD.weeksBeforeHint + 1)
  const profile = await db.profile.get('main')
  const light = new Set(
    (await db.workouts.toArray()).filter((w) => inDeload(profile?.deloads, dayNumber(w.startedAt))).map((w) => w.id),
  )
  const counted = new Set((await db.workouts.toArray()).filter((w) => w.counted && !light.has(w.id)).map((w) => w.id))
  const sets = (await db.sets.toArray()).filter((s) => counted.has(s.workoutId))
  const byEx = new Map<string, typeof sets>()
  for (const s of sets) (byEx.get(s.exerciseId) ?? byEx.set(s.exerciseId, []).get(s.exerciseId)!).push(s)
  const lifts: Record<string, number[]> = {}
  for (const [id, list] of byEx) {
    if (getExercise(id).type !== 'compound' || metricFor(id) !== 'oneRm') continue
    lifts[id] = exerciseSeries(list, 'oneRm').map((p) => p.value)
  }
  const since = today - DELOAD.failureWindowDays
  const rated = sets.filter((s) => !s.warmup && typeof s.rir === 'number' && dayNumber(s.loggedAt) > since)
  let stalledLifts = 0
  for (const [id, list] of byEx) if (getExercise(id).type === 'compound' && detectStall(list)) stalledLifts++
  // Während einer leichten Woche und direkt danach gibt es keinen neuen Hinweis.
  // Ein laufender Run bringt seine leichte Woche selbst mit
  if (inDeload(profile?.deloads, today) || (await activeRun(db, today))) return { suggest: false, reasons: [] }
  return deloadAdvice({
    weeks, lifts, today, snoozedUntil: profile?.deloadSnoozeDay, stalledLifts,
    effort: { rated: rated.length, failed: rated.filter((s) => s.rir === 0).length },
  })
}

/** Workouts, die in einer leichten Woche stattfanden. Ihre Gewichte sind keine Grundlage für Vorschläge. */
export async function lightWorkoutIds(db: AppDB): Promise<Set<number>> {
  const p = await db.profile.get('main')
  if (!p?.deloads?.length) return new Set()
  return new Set((await db.workouts.toArray()).filter((w) => inDeload(p.deloads, dayNumber(w.startedAt))).map((w) => w.id!))
}

/** Startet eine leichte Woche ab heute. Streak, Quests und Plan laufen normal weiter. */
export async function startDeload(db: AppDB, today: number): Promise<void> {
  const p = await db.profile.get('main')
  if (!p || inDeload(p.deloads, today)) return
  await db.profile.update('main', {
    deloads: [...(p.deloads ?? []), { from: today, to: today + DELOAD.weekDays - 1 }],
    deloadSnoozeDay: today + DELOAD.snoozeDays,
  })
}

/** Beendet eine laufende leichte Woche früher. */
export async function endDeload(db: AppDB, today: number): Promise<void> {
  const p = await db.profile.get('main')
  if (!p) return
  await db.profile.update('main', {
    deloads: (p.deloads ?? []).map((d) => (today >= d.from && today <= d.to ? { ...d, to: today - 1 } : d)).filter((d) => d.to >= d.from),
  })
}

/** Läuft gerade eine leichte Woche? Liefert die Tage, die noch bleiben (heute eingerechnet). */
export function useDeloadWeek(today: number): { left: number } | null | undefined {
  return useLiveQuery(async () => {
    const p = await appDb.profile.get('main')
    const d = (p?.deloads ?? []).find((x) => today >= x.from && today <= x.to)
    return d ? { left: d.to - today + 1 } : null
  }, [today])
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

/** Bestes geschätztes 1RM je Übung mit Kraftstandard (nur Arbeitssätze mit höchstens so vielen Wiederholungen wie bei Rekorden). */
export function useBestOneRms(): Record<string, number> | undefined {
  return useLiveQuery(async () => {
    const out: Record<string, number> = {}
    for (const s of await appDb.sets.toArray()) {
      if (s.warmup || !(s.exerciseId in STANDARDS) || s.weightKg <= 0 || s.reps > PR.maxRepsFor1RM) continue
      out[s.exerciseId] = Math.max(out[s.exerciseId] ?? 0, epley1RM(s.weightKg, s.reps))
    }
    return out
  }, [])
}
