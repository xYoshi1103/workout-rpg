import Dexie, { type Table } from 'dexie'
import type { Profile, Settings } from './types'

/**
 * DATENBANK-VERSIONIERUNG
 * Regel: Bestehende version()-Bloecke NIE aendern. Neue Tabellen/Indizes immer
 * als neuer Block (version(2), version(3) ...) mit .upgrade() fuer Datenumbau.
 * So zerstoeren Updates nie vorhandene Daten.
 */
export type AppDB = Dexie & {
  settings: Table<Settings, string>
  profile: Table<Profile, string>
}

export const db = new Dexie('workout-rpg') as AppDB

db.version(1).stores({
  settings: 'id',
  profile: 'id',
})

// Beispiel fuer spaeter (Phase 2):
// db.version(2).stores({ workouts: '++id, date', sets: '++id, workoutId, exerciseId' })
