import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import type { StreakInfo } from '../game/streak'
import { dayNumber } from '../lib/date'
import { db } from './db'
import { loadStreak } from './history'
import { getTemplate } from './library'
import { addSet, completeWorkout, createWorkout, isExtraWorkout, removeSet, removeWorkout } from './progress'
import type { SetRecord, WorkoutRecord } from './types'

export const FREE_SESSION = 'Freies Training'

export const startWorkout = async (session: string) => createWorkout(db, session, await getTemplate(db, session))

/** Ersetzt eine Übung im laufenden Workout. Schon geloggte Sätze bleiben bei der alten Übung. */
export async function swapExerciseInWorkout(workoutId: number, oldId: string, newId: string): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.get(workoutId)
    if (!w || oldId === newId) return
    const ids = w.exerciseIds.includes(newId)
      ? w.exerciseIds.filter((x) => x !== oldId)
      : w.exerciseIds.map((x) => (x === oldId ? newId : x))
    await db.workouts.update(workoutId, { exerciseIds: ids })
  })
}
export const logSet = (s: Omit<SetRecord, 'id' | 'loggedAt' | 'prs'>) => addSet(db, s)
export const deleteSet = (id: number) => removeSet(db, id)
export const finishWorkout = (id: number) => completeWorkout(db, id)
/** Verwirft ein Workout samt Sätzen und deren XP (nur für leere/abgebrochene Einheiten). */
export const discardWorkout = (id: number) => removeWorkout(db, id)

export async function addExerciseToWorkout(workoutId: number, exerciseId: string): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.get(workoutId)
    if (w && !w.exerciseIds.includes(exerciseId)) {
      await db.workouts.update(workoutId, { exerciseIds: [...w.exerciseIds, exerciseId] })
    }
  })
}

export async function getExerciseHistory(exerciseId: string): Promise<SetRecord[]> {
  return db.sets.where('exerciseId').equals(exerciseId).sortBy('loggedAt')
}

/** Alle Sätze einer Übung, aufsteigend. `undefined` = lädt noch. */
export function useExerciseHistory(exerciseId: string | undefined): SetRecord[] | undefined {
  return useLiveQuery(() => (exerciseId ? getExerciseHistory(exerciseId) : []), [exerciseId])
}

/** Arbeitssätze der letzten früheren Einheit mit dieser Übung. */
export function lastSessionSets(history: readonly SetRecord[], currentWorkoutId: number): SetRecord[] {
  const old = history.filter((s) => !s.warmup && s.workoutId !== currentWorkoutId)
  const lastId = old[old.length - 1]?.workoutId
  return old.filter((s) => s.workoutId === lastId)
}

/** `undefined` = lädt noch, `null` = kein laufendes Workout. */
export function useActiveWorkout(): WorkoutRecord | null | undefined {
  return useLiveQuery(async () => {
    const w = await db.workouts.orderBy('startedAt').reverse().first()
    return w && w.endedAt == null ? w : null
  }, [])
}

export function useWorkoutSets(workoutId: number | undefined): SetRecord[] {
  return (
    useLiveQuery(
      () => (workoutId == null ? [] : db.sets.where('workoutId').equals(workoutId).sortBy('loggedAt')),
      [workoutId],
    ) ?? []
  )
}

export function useWorkoutCount(): number {
  return useLiveQuery(() => db.workouts.count(), []) ?? 0
}

/** Heutiger Tag, aktualisiert sich, wenn die App wieder in den Vordergrund kommt. */
export function useToday(): number {
  const [day, setDay] = useState(() => dayNumber(Date.now()))
  useEffect(() => {
    const h = () => setDay(dayNumber(Date.now()))
    document.addEventListener('visibilitychange', h)
    return () => document.removeEventListener('visibilitychange', h)
  }, [])
  return day
}

/** true, sobald der Wochenplan voll ist */
export function useWeekFull(): boolean {
  const today = useToday()
  return useLiveQuery(() => isExtraWorkout(db), [today]) ?? false
}

export function useStreak(): StreakInfo | undefined {
  const today = useToday()
  return useLiveQuery(async () => {
    const done = (await db.workouts.orderBy('startedAt').toArray()).filter((w) => w.counted)
    return loadStreak(db, done.map((w) => dayNumber(w.startedAt)), today)
  }, [today])
}
