import { useLiveQuery } from 'dexie-react-hooks'
import type { PlanItem } from '../game/setplan'
import { blockOf, exercisesOf, withSwaps } from '../game/program'
import { muscleWeek, type MuscleState } from '../game/muscleWeek'
import { dateOfDay, weekStart } from '../lib/date'
import { db } from './db'
import { useProgram, type ProgramState } from './program'
import type { Goal } from './types'
import { setGoalOf, useToday } from './workouts'

const startOf = (day: number) => dateOfDay(day).setHours(0, 0, 0, 0)

/** Läuft gerade die leichte Woche des Plans? */
export const isLightWeek = (p: ProgramState | null): boolean => !!p && !!blockOf(p.plan, p.week).light

/** Muskeln der Kalenderwoche. `back` = so viele Wochen zurück. `undefined` = lädt noch. */
export function useMuscleWeek(goal: Goal, back = 0): MuscleState[] | undefined {
  const monday = weekStart(useToday()) - back * 7
  const program = useProgram()
  const data = useLiveQuery(async () => {
    const sets = await db.sets.where('loggedAt').between(startOf(monday), startOf(monday + 7), true, false).toArray()
    const running = (await db.workouts.toArray()).find((w) => !w.endedAt)
    const open: PlanItem[] = running ? await Promise.all(running.exerciseIds.map(async (id) => {
      const n = await db.sets.where({ workoutId: running.id!, exerciseId: id }).filter((x) => !x.warmup).count()
      return { id, sets: Math.max(0, setGoalOf(running, id) - n) }
    })) : []
    return { sets, running, open }
  }, [monday])
  if (!data || program === undefined) return undefined
  const planned: PlanItem[] = []
  if (!back) {
    planned.push(...data.open)
    if (program) for (const [day, slot] of program.days) {
      // Das laufende Training steckt schon in `open`
      if (day >= monday + 7 || (data.running?.program?.run === program.start.run && data.running.program.slot === slot.index)) continue
      planned.push(...withSwaps(exercisesOf(program.plan, slot.week, slot.session), program.start.swaps).map((x) => ({ id: x.id, sets: x.sets.length })))
    }
  }
  return muscleWeek(data.sets, planned, goal)
}

