import { useLiveQuery } from 'dexie-react-hooks'
import { getExercise } from '../config/exercises'
import { bestByExercise, buildPrint, type Print } from '../game/fingerprint'
import { setVolume } from '../game/strength'
import { db as appDb } from './db'
import type { WorkoutRecord } from './types'

export interface PrintEntry {
  workout: WorkoutRecord
  print: Print
  volumeKg: number
  records: number
}

/** Fingerabdrücke aller abgeschlossenen, gezählten Workouts, älteste zuerst. */
export function usePrints(): PrintEntry[] | undefined {
  return useLiveQuery(async () => {
    const workouts = (await appDb.workouts.toArray()).filter((w) => w.endedAt != null && w.counted).sort((a, b) => a.startedAt - b.startedAt)
    const sets = await appDb.sets.toArray()
    const best = bestByExercise(sets)
    const byWorkout = new Map<number, typeof sets>()
    for (const s of sets) (byWorkout.get(s.workoutId) ?? byWorkout.set(s.workoutId, []).get(s.workoutId)!).push(s)
    return workouts.map((w) => {
      const mine = byWorkout.get(w.id!) ?? []
      const working = mine.filter((s) => !s.warmup)
      return {
        workout: w,
        print: buildPrint(w.id!, mine, best, (e) => getExercise(e).group),
        volumeKg: working.reduce((a, s) => a + setVolume(s.weightKg, s.reps), 0),
        records: working.filter((s) => s.prs?.length).length,
      }
    })
  }, [])
}
