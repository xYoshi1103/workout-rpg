import { useLiveQuery } from 'dexie-react-hooks'
import { SESSION_TEMPLATES } from '../config/exercises'
import { db } from './db'
import type { SetRecord, WorkoutRecord } from './types'

export const FREE_SESSION = 'Freies Training'

export async function startWorkout(session: string): Promise<number> {
  const ids = [...(SESSION_TEMPLATES[session] ?? [])]
  return db.workouts.add({ startedAt: Date.now(), session, exerciseIds: ids })
}

export async function logSet(s: Omit<SetRecord, 'id' | 'loggedAt'>): Promise<number> {
  return db.sets.add({ ...s, loggedAt: Date.now() })
}

export async function deleteSet(id: number): Promise<void> {
  await db.sets.delete(id)
}

export async function addExerciseToWorkout(workoutId: number, exerciseId: string): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.get(workoutId)
    if (w && !w.exerciseIds.includes(exerciseId)) {
      await db.workouts.update(workoutId, { exerciseIds: [...w.exerciseIds, exerciseId] })
    }
  })
}

export async function finishWorkout(id: number): Promise<void> {
  await db.workouts.update(id, { endedAt: Date.now() })
}

/** Verwirft ein Workout samt Saetzen (nur fuer leere/abgebrochene Einheiten). */
export async function discardWorkout(id: number): Promise<void> {
  await db.transaction('rw', db.workouts, db.sets, async () => {
    await db.sets.where('workoutId').equals(id).delete()
    await db.workouts.delete(id)
  })
}

/** Zuletzt geloggter Arbeitssatz (kein Aufwaermen) dieser Uebung, workoutuebergreifend. */
export async function getLastEntry(exerciseId: string): Promise<SetRecord | undefined> {
  const rows = await db.sets.where('exerciseId').equals(exerciseId).toArray()
  let best: SetRecord | undefined
  for (const r of rows) if (!r.warmup && (!best || r.loggedAt > best.loggedAt)) best = r
  return best
}

/** `undefined` = laedt noch, `null` = kein laufendes Workout. */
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
