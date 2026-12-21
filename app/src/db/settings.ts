import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db } from './db'
import { DEFAULT_SETTINGS } from './settings-defaults'
import type { Profile, Settings } from './types'

export { DEFAULT_SETTINGS }

/** Beim App-Start: fehlende Datensaetze anlegen, nichts ueberschreiben. */
export async function ensureDefaults(): Promise<void> {
  await db.transaction('rw', db.settings, db.profile, async () => {
    if (!(await db.settings.get('main'))) await db.settings.put(DEFAULT_SETTINGS)
    if (!(await db.profile.get('main'))) {
      await db.profile.put({ id: 'main', xp: 0, createdAt: Date.now() })
    }
  })
}

/** Settings immer mit Defaults mischen, damit neue Felder spaeter nie fehlen. */
export function useSettings(): Settings | undefined {
  const row = useLiveQuery(() => db.settings.get('main'), [])
  return useMemo(() => (row ? { ...DEFAULT_SETTINGS, ...row } : undefined), [row])
}

export function useProfile(): Profile | undefined {
  return useLiveQuery(() => db.profile.get('main'), [])
}

/** Aendert nur Einstellungen. Level, XP, Streak etc. bleiben unberuehrt. */
export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  await db.settings.update('main', patch)
}
