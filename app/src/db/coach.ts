import { useLiveQuery } from 'dexie-react-hooks'
import { isLight } from '../game/coach'
import { db } from './db'
import { updateSettings } from './settings'
import type { CoachChoice, WorkoutRecord } from './types'
import { swapExerciseInWorkout } from './workouts'

/** Trainings aus leichten Wochen. `undefined` = lädt noch. */
export const useLightWorkouts = (): ReadonlySet<number> | undefined =>
  useLiveQuery(async () => new Set((await db.workouts.toArray()).filter(isLight).map((w) => w.id!)), [])

/** Merkt sich deine Entscheidung. Ab jetzt wird für diese Übung neu verglichen. */
export async function chooseCoach(exerciseId: string, kind: CoachChoice['kind'], at = Date.now()): Promise<void> {
  await db.transaction('rw', db.profile, async () => {
    const p = await db.profile.get('main')
    if (p) await db.profile.update('main', { coach: { ...p.coach, [exerciseId]: { kind, at } } })
  })
}

/** Tauscht heute und, wenn das Training zum laufenden Plan gehört, auch in allen weiteren Wochen. */
export async function swapForPlan(workout: WorkoutRecord, from: string, to: string): Promise<void> {
  await swapExerciseInWorkout(workout.id!, from, to)
  const program = (await db.settings.get('main'))?.program
  if (!program || program.run !== workout.program?.run) return
  // Schon einmal getauscht: die ursprüngliche Übung des Plans bleibt der Bezug
  const original = Object.entries(program.swaps ?? {}).find(([, now]) => now === from)?.[0] ?? from
  await setPlanSwap(original, to)
}

/** `to` fehlt = wieder die Übung aus dem Plan */
export async function setPlanSwap(original: string, to?: string): Promise<void> {
  const program = (await db.settings.get('main'))?.program
  if (!program) return
  const swaps = { ...program.swaps }
  if (to && to !== original) swaps[original] = to
  else delete swaps[original]
  await updateSettings({ program: { ...program, swaps } })
}
