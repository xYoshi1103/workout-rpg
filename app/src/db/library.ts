import { useLiveQuery } from 'dexie-react-hooks'
import { SESSION_TEMPLATES, allExercises, setCustomExercises, type Exercise } from '../config/exercises'
import type { AppDB } from './db'
import { db as appDb } from './db'
import { sessionRotation } from '../game/plan'
import { autoSets, clampSets, fallbackSets, muscleFrequency, type PlanItem, type SetMap } from '../game/setplan'
import type { Settings } from './types'

/** Eigene Übungen in die Nachschlageliste laden. Beim Start und nach jeder Änderung aufrufen. */
export async function syncCustomExercises(db: AppDB = appDb): Promise<void> {
  setCustomExercises(await db.customExercises.toArray())
}

export function useCustomExercises(): Exercise[] | undefined {
  return useLiveQuery(async () => {
    const list = await appDb.customExercises.toArray()
    setCustomExercises(list)
    return list
  }, [])
}

export async function saveCustomExercise(db: AppDB, ex: Exercise): Promise<void> {
  await db.customExercises.put({ ...ex, custom: true })
  await syncCustomExercises(db)
}

/** Löschen geht nur, solange die Übung nirgends vorkommt. Sonst bleibt der Verlauf lesbar. */
export async function deleteCustomExercise(db: AppDB, id: string): Promise<'ok' | 'in-use'> {
  const used =
    (await db.sets.where('exerciseId').equals(id).count()) > 0 ||
    (await db.templates.toArray()).some((t) => t.exerciseIds.includes(id))
  if (used) return 'in-use'
  await db.customExercises.delete(id)
  await syncCustomExercises(db)
  return 'ok'
}

export async function getTemplate(db: AppDB, session: string): Promise<string[]> {
  const own = await db.templates.get(session)
  return own ? [...own.exerciseIds] : [...(SESSION_TEMPLATES[session] ?? [])]
}

/** Speichert Übungen, Cardio-Minuten und (falls angegeben) feste Sätze. Ob es ein zusätzlicher Plan ist, bleibt erhalten. */
export async function saveTemplate(db: AppDB, session: string, exerciseIds: string[], sets?: SetMap, own?: boolean, minutes?: SetMap): Promise<void> {
  await db.transaction('rw', db.templates, async () => {
    const old = await db.templates.get(session)
    await db.templates.put({
      session, exerciseIds,
      ...(sets ? { sets: Object.fromEntries(exerciseIds.map((id) => [id, clampSets(sets[id] ?? fallbackSets(id))])) } : {}),
      ...(minutes && Object.keys(minutes).length ? { minutes } : {}),
      ...((own ?? old?.own) ? { own: true } : {}),
    })
  })
}

/** Zurück zur Standardliste. Ein zusätzlicher Plan wird dabei gelöscht. */
export const resetTemplate = (db: AppDB, session: string) => db.templates.delete(session)

export interface SessionPlan {
  session: string
  items: PlanItem[]
  /** Übungen oder Sätze von dir angepasst */
  custom: boolean
  /** Sätze von dir festgelegt */
  fixedSets: boolean
  /** Zusätzlicher Plan außerhalb des Splits */
  own: boolean
}

/** Alle Einheiten des Splits und deine zusätzlichen Pläne, mit Sätzen. */
export async function loadPlans(db: AppDB, s: Settings): Promise<SessionPlan[]> {
  const saved = new Map((await db.templates.toArray()).map((t) => [t.session, t]))
  const rotation = sessionRotation(s)
  const base = [...new Set([...rotation, ...(s.focus === 'gym' ? [] : ['Lauf'])])]
  const names = [...base, ...[...saved.values()].filter((t) => t.own && !base.includes(t.session)).map((t) => t.session)]
  const lists = Object.fromEntries(names.map((n) => [n, saved.get(n)?.exerciseIds ?? SESSION_TEMPLATES[n] ?? []]))
  const freq = muscleFrequency(rotation, lists, s.trainingDays.length)
  return names.map((n) => {
    const t = saved.get(n)
    const own = !base.includes(n)
    const auto = autoSets(lists[n], s.goal, own ? () => 1 : freq)
    return {
      session: n,
      items: lists[n].map((id) => ({ id, sets: t?.sets?.[id] ?? auto[id], ...(t?.minutes?.[id] ? { min: t.minutes[id] } : {}) })),
      custom: !!t, fixedSets: !!t?.sets, own,
    }
  })
}

export const usePlans = (s: Settings): SessionPlan[] | undefined => useLiveQuery(() => loadPlans(appDb, s), [s])

export const usedExerciseNames = (except?: string) =>
  allExercises().filter((x) => x.id !== except).map((x) => x.name)
