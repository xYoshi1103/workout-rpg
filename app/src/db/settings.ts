import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { dayNumber } from '../lib/date'
import { db } from './db'
import { syncCustomExercises } from './library'
import { openMine, retireExtras, retireRuns } from './mine'
import { backfillWorkouts, ensurePlanHistory } from './progress'
import { DEFAULT_SETTINGS } from './settings-defaults'
import type { Profile, Settings } from './types'

export { DEFAULT_SETTINGS }

/** Beim App-Start: fehlende Datensätze anlegen, nichts überschreiben. */
export async function ensureDefaults(): Promise<void> {
  await db.transaction('rw', db.settings, db.profile, async () => {
    if (!(await db.settings.get('main'))) await db.settings.put(DEFAULT_SETTINGS)
    if (!(await db.profile.get('main'))) {
      await db.profile.put({ id: 'main', xp: 0, createdAt: Date.now() })
    }
  })
  await syncCustomExercises(db)
  await ensurePlanHistory(db)
  await backfillWorkouts(db)
  await retireRuns(db, dayNumber(Date.now()))
  await openMine(db)
  await retireExtras(db)
}

/** Settings immer mit Defaults mischen, damit neue Felder später nie fehlen. */
export function useSettings(): Settings | undefined {
  const row = useLiveQuery(() => db.settings.get('main'), [])
  return useMemo(() => (row ? { ...DEFAULT_SETTINGS, ...row } : undefined), [row])
}

export function useProfile(): Profile | undefined {
  return useLiveQuery(() => db.profile.get('main'), [])
}

/** Wählt die Farbwelt der App. */
export async function updateWorld(world: string): Promise<void> {
  await db.profile.update('main', { world })
}

/** Ändert nur Einstellungen. Trainings, Rekorde und Geld bleiben unberührt. */
export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  await db.transaction('rw', db.settings, db.planHistory, async () => {
    await db.settings.update('main', patch)
    // Neue Trainingstage gelten ab heute, die Vergangenheit bleibt bewertet wie geplant.
    if (patch.trainingDays) await db.planHistory.put({ day: dayNumber(Date.now()), trainingDays: patch.trainingDays })
  })
}
