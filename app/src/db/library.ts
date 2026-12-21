import { useLiveQuery } from 'dexie-react-hooks'
import { SESSION_TEMPLATES, allExercises, setCustomExercises, type Exercise } from '../config/exercises'
import type { AppDB } from './db'
import { db as appDb } from './db'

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

export const saveTemplate = (db: AppDB, session: string, exerciseIds: string[]) =>
  db.templates.put({ session, exerciseIds })

/** Zurück zur Standardliste. */
export const resetTemplate = (db: AppDB, session: string) => db.templates.delete(session)

/** Aktuelle Übungslisten aller Einheiten (eigene Anpassung, sonst Standard). */
export function useTemplates(sessions: readonly string[]): { list: Record<string, string[]>; custom: Set<string> } | undefined {
  const key = sessions.join('|')
  return useLiveQuery(async () => {
    const own = new Map((await appDb.templates.toArray()).map((t) => [t.session, t.exerciseIds]))
    const list: Record<string, string[]> = {}
    for (const s of sessions) list[s] = [...(own.get(s) ?? SESSION_TEMPLATES[s] ?? [])]
    return { list, custom: new Set(sessions.filter((s) => own.has(s))) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}

export const usedExerciseNames = (except?: string) =>
  allExercises().filter((x) => x.id !== except).map((x) => x.name)
