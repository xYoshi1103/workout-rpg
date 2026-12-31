import { useLiveQuery } from 'dexie-react-hooks'
import { SLOTS, doneSlots, exercisesOf, schedule, type ProgramStart, type Schedule, type Slot } from '../game/program'
import { dayNumber } from '../lib/date'
import type { AppDB } from './db'
import { db as appDb } from './db'
import { createWorkout } from './progress'
import { updateSettings } from './settings'
import { useToday } from './workouts'

export interface ProgramState extends Schedule {
  start: ProgramStart
  /** Erledigte Einheiten: Nummer und Tag */
  finished: Map<number, number>
  /** Tag → erledigte Einheit */
  doneOn: Map<number, Slot>
  /** Woche, in der du gerade bist */
  week: number
}

export async function loadProgram(db: AppDB, today: number): Promise<ProgramState | null> {
  const start = (await db.settings.get('main'))?.program
  if (!start) return null
  const done = doneSlots(await db.workouts.toArray(), start.run, dayNumber)
  const plan = schedule(start, done, today)
  const trainedToday = done.find((d) => d.day === today)
  return {
    ...plan, start,
    finished: new Map(done.map((d) => [d.slot, d.day])),
    doneOn: new Map(done.map((d) => [d.day, SLOTS[d.slot]])),
    week: (trainedToday ? SLOTS[trainedToday.slot] : plan.next ?? SLOTS[SLOTS.length - 1]).week,
  }
}

/** `undefined` = lädt noch, `null` = kein Programm gestartet */
export function useProgram(): ProgramState | null | undefined {
  const today = useToday()
  return useLiveQuery(() => loadProgram(appDb, today), [today])
}

/** Neuer Durchgang ab diesem Tag. Alle früheren Trainings bleiben. */
export const startProgram = (day: number, now = Date.now()) => updateSettings({ program: { run: now, day } })

export async function startProgramWorkout(db: AppDB, start: ProgramStart, slot: Slot, at = Date.now()): Promise<number> {
  const list = exercisesOf(slot.week, slot.session)
  return createWorkout(db, slot.session, list.map((x) => x.id), at, {
    setGoals: Object.fromEntries(list.map((x) => [x.id, x.sets.length])),
    plan: Object.fromEntries(list.map((x) => [x.id, x.sets])),
    program: { run: start.run, slot: slot.index },
  })
}
