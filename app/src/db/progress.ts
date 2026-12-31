import { getExercise } from '../config/exercises'
import { mineFactor } from '../game/mine'
import { detectPRs, type PersonalRecord } from '../game/pr'
import { daysIn, inBudget, programOf, slotsOf } from '../game/program'
import { planOn, sessionBudget, workoutCounts } from '../game/worth'
import { dayNumber, weekStart } from '../lib/date'
import { BASE_DAYS_PER_WEEK } from '../config/balance'
import type { AppDB } from './db'
import { dropHaul, settleMine } from './mine'
import { DEFAULT_SETTINGS } from './settings-defaults'
import type { SetRecord, WorkoutRecord } from './types'

type Extra = Partial<Pick<WorkoutRecord, 'setGoals' | 'cardioMin' | 'plan' | 'program'>>

/** Legt fest, wie viel Erz dieses Workout wert ist. Mehr als der Plan bringt nichts extra. */
async function workoutFactors(db: AppDB, startedAt: number, program?: WorkoutRecord['program']) {
  const today = dayNumber(startedAt)
  const past = (await db.workouts.where('startedAt').below(startedAt).sortBy('startedAt')).filter((w) => w.counted)
  const pastDays = past.map((w) => dayNumber(w.startedAt))
  const plan = programOf(program?.id)
  const slot = program && slotsOf(plan)[program.slot]
  if (slot) {
    const share = 1 / daysIn(plan, slot.week)
    return { share, xpFactor: inBudget(pastDays, today) ? share * BASE_DAYS_PER_WEEK : 0 }
  }
  const days = planOn(await db.planHistory.orderBy('day').toArray(), today).length || DEFAULT_SETTINGS.trainingDays.length
  const monday = weekStart(today)
  const used = past.filter((_, i) => pastDays[i] >= monday).reduce((a, w) => a + (w.share ?? 0), 0)
  const { share, factor } = sessionBudget(days, used)
  return { share, xpFactor: factor }
}

/** Wäre ein Workout jetzt Mehrtraining über den Plan hinaus? Dann bringt es kein Erz. */
export const isExtraWorkout = async (db: AppDB, at = Date.now(), program?: WorkoutRecord['program']) =>
  mineFactor(await workoutFactors(db, at, program)) === 0

export async function createWorkout(db: AppDB, session: string, exerciseIds: string[], startedAt = Date.now(), extra: Extra = {}): Promise<number> {
  return db.transaction('rw', db.workouts, db.planHistory, async () =>
    db.workouts.add({ startedAt, session, exerciseIds, ...extra, ...(await workoutFactors(db, startedAt, extra.program)) }),
  )
}

export interface SetResult {
  setId: number
  loggedAt: number
  prs: PersonalRecord[]
  /** Erster Rekord dieser Übung im Workout: große Feier */
  bigMoment: boolean
}

async function markRecords(db: AppDB, set: SetRecord): Promise<SetResult> {
  const history = (await db.sets.where('exerciseId').equals(set.exerciseId).toArray()).filter((x) => x.id !== set.id && x.loggedAt <= set.loggedAt)
  const prs = detectPRs(history, set, !getExercise(set.exerciseId).bodyKg)
  const bigMoment = prs.length > 0 && !history.some((x) => x.workoutId === set.workoutId && x.prs?.length)
  if (prs.length) await db.sets.update(set.id!, { prs: prs.map((p) => p.type) })
  return { setId: set.id!, loggedAt: set.loggedAt, prs, bigMoment }
}

export async function addSet(db: AppDB, input: Omit<SetRecord, 'id' | 'loggedAt' | 'prs'>, at = Date.now()): Promise<SetResult> {
  return db.transaction('rw', db.workouts, db.sets, async () => {
    const w = await db.workouts.get(input.workoutId)
    if (!w || w.endedAt != null) throw new Error('Workout läuft nicht mehr.')
    const row: SetRecord = { ...input, loggedAt: at }
    const id = await db.sets.add({ ...row })
    return markRecords(db, { ...row, id })
  })
}

export const removeSet = (db: AppDB, id: number): Promise<void> => db.sets.delete(id)

/** Löscht ein Workout mit Sätzen und Erz. */
export async function removeWorkout(db: AppDB, id: number): Promise<void> {
  await db.transaction('rw', db.workouts, db.sets, db.hauls, db.mine, async () => {
    await dropHaul(db, id)
    await db.sets.where('workoutId').equals(id).delete()
    await db.workouts.delete(id)
  })
}

const FORGOTTEN_MS = 2 * 3600000

export async function completeWorkout(db: AppDB, id: number, at = Date.now()): Promise<boolean> {
  return db.transaction('rw', db.tables, async () => {
    const w = await db.workouts.get(id)
    if (!w || w.endedAt != null) return false
    const sets = await db.sets.where('workoutId').equals(id).toArray()
    const counted = workoutCounts(sets)
    // Vergessen zu beenden? Dann zählt der letzte Satz als Ende.
    const last = sets.reduce((a, s) => Math.max(a, s.loggedAt), w.startedAt)
    const endedAt = at - last > FORGOTTEN_MS ? last : at
    await db.workouts.update(id, { endedAt, counted })
    if (counted) await settleMine(db, { ...w, endedAt, counted }, endedAt)
    return true
  })
}

/** Startdatensatz für den Planverlauf, falls er fehlt (Update oder altes Backup). */
export async function ensurePlanHistory(db: AppDB): Promise<void> {
  await db.transaction('rw', db.planHistory, db.settings, db.workouts, async () => {
    if ((await db.planHistory.count()) > 0) return
    const s = await db.settings.get('main')
    const first = await db.workouts.orderBy('startedAt').first()
    await db.planHistory.put({
      day: dayNumber(Math.min(first?.startedAt ?? Infinity, Date.now())),
      trainingDays: s?.trainingDays ?? DEFAULT_SETTINGS.trainingDays,
    })
  })
}

/** Ganz alte Workouts ohne Bewertung nachträglich ergänzen. Mehrfach aufrufbar. */
export async function backfillWorkouts(db: AppDB): Promise<void> {
  await db.transaction('rw', db.workouts, db.sets, db.planHistory, async () => {
    const open = (await db.workouts.orderBy('startedAt').toArray()).filter((w) => w.xpFactor === undefined)
    for (const w of open) {
      const sets = await db.sets.where('workoutId').equals(w.id!).sortBy('loggedAt')
      for (const s of sets) await markRecords(db, s)
      await db.workouts.put({ ...w, ...(await workoutFactors(db, w.startedAt, w.program)), ...(w.endedAt != null && { counted: workoutCounts(sets) }) })
    }
  })
}
