import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { dayNumber } from '../lib/date'
import { db } from './db'
import { syncCustomExercises } from './library'
import { backfillXp, ensurePlanHistory, unlockAchievements } from './progress'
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
  await backfillXp(db)
  // Abzeichen für schon vorhandene Daten still nachtragen (ohne Feier)
  if ((await db.workouts.count()) > 0) await unlockAchievements(db, Date.now())
}

/** Settings immer mit Defaults mischen, damit neue Felder später nie fehlen. */
export function useSettings(): Settings | undefined {
  const row = useLiveQuery(() => db.settings.get('main'), [])
  return useMemo(() => (row ? { ...DEFAULT_SETTINGS, ...row } : undefined), [row])
}

export function useProfile(): Profile | undefined {
  return useLiveQuery(() => db.profile.get('main'), [])
}

/** Wahl von Farbthema und Titel (reine Anzeige, ändert keinen Fortschritt). */
export async function updateLook(patch: Pick<Profile, 'theme' | 'title'>): Promise<void> {
  await db.profile.update('main', patch)
}

/** Freigeschaltete Abzeichen als Menge. */
export function useUnlockedIds(): ReadonlySet<string> | undefined {
  return useLiveQuery(async () => new Set((await db.achievements.toArray()).map((a) => a.id)), [])
}

/** Ändert nur Einstellungen. Level, XP, Streak etc. bleiben unberührt. */
export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  await db.transaction('rw', db.settings, db.planHistory, async () => {
    await db.settings.update('main', patch)
    // Neue Trainingstage gelten ab heute, die Vergangenheit bleibt bewertet wie geplant.
    if (patch.trainingDays) await db.planHistory.put({ day: dayNumber(Date.now()), trainingDays: patch.trainingDays })
  })
}
