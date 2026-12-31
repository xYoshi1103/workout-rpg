import { useLiveQuery } from 'dexie-react-hooks'
import type { Program } from '../config/program'
import { doneSlots, exercisesOf, programOf, schedule, slotsOf, withSwaps, type ProgramStart, type Schedule, type Slot } from '../game/program'
import { dayNumber } from '../lib/date'
import type { AppDB } from './db'
import { db as appDb } from './db'
import { createWorkout } from './progress'
import { updateSettings } from './settings'
import { useToday } from './workouts'

export interface ProgramState extends Schedule {
  start: ProgramStart
  /** Der laufende Plan */
  plan: Program
  slots: readonly Slot[]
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
  const workouts = await db.workouts.toArray()
  const done = doneSlots(workouts, start.run, dayNumber)
  // Heute schon nach einem anderen Plan trainiert: hier geht es frühestens morgen weiter
  const switched = workouts.some((w) => w.program && w.program.run !== start.run && w.counted && dayNumber(w.startedAt) === today)
  const plan = programOf(start.id), slots = slotsOf(plan)
  const ahead = schedule(start, done, switched ? today + 1 : today)
  const trainedToday = done.find((d) => d.day === today)
  return {
    ...ahead, start, plan, slots,
    finished: new Map(done.map((d) => [d.slot, d.day])),
    doneOn: new Map(done.map((d) => [d.day, slots[d.slot]])),
    week: (trainedToday ? slots[trainedToday.slot] : ahead.next ?? slots[slots.length - 1]).week,
  }
}

/** `undefined` = lädt noch, `null` = kein Plan gestartet */
export function useProgram(): ProgramState | null | undefined {
  const today = useToday()
  return useLiveQuery(() => loadProgram(appDb, today), [today])
}

/** Neuer Durchgang ab diesem Tag. Alle früheren Trainings bleiben. */
export const startProgram = (id: string, day: number, now = Date.now()) => updateSettings({ program: { run: now, day, id } })
/** Plan beenden. Die Trainings bleiben, er lässt sich später fortsetzen. */
export const stopProgram = () => updateSettings({ program: undefined })

/** Angefangener, nicht fertiger Durchgang dieses Plans, bei dem man weitermachen kann */
export async function pausedRun(db: AppDB, id: string, except?: number): Promise<{ run: number; done: number } | null> {
  const mine = (await db.workouts.toArray()).filter((w) => w.program && w.counted && programOf(w.program.id).id === id)
  const run = Math.max(...mine.map((w) => w.program!.run))
  if (!mine.length || run === except) return null
  const done = doneSlots(mine, run, dayNumber).length
  return done < slotsOf(programOf(id)).length ? { run, done } : null
}

export async function startProgramWorkout(db: AppDB, start: ProgramStart, slot: Slot, at = Date.now()): Promise<number> {
  const list = withSwaps(exercisesOf(programOf(start.id), slot.week, slot.session), start.swaps)
  return createWorkout(db, slot.session, list.map((x) => x.id), at, {
    setGoals: Object.fromEntries(list.map((x) => [x.id, x.sets.length])),
    plan: Object.fromEntries(list.map((x) => [x.id, x.sets])),
    program: { run: start.run, slot: slot.index, ...(start.id && { id: start.id }) },
  })
}
