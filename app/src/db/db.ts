import Dexie, { type Table } from 'dexie'
import type { Profile, SetRecord, Settings, WorkoutRecord } from './types'

/**
 * DATENBANK-VERSIONIERUNG
 * Regel: Bestehende version()-Bloecke NIE aendern. Neue Tabellen/Indizes immer
 * als neuer Block (version(3), version(4) ...) mit .upgrade() fuer Datenumbau.
 * So zerstoeren Updates nie vorhandene Daten.
 * SCHEMA_VERSION muss immer die hoechste version() sein (ein Test prueft das).
 */
export const SCHEMA_VERSION = 2

export type AppDB = Dexie & {
  settings: Table<Settings, string>
  profile: Table<Profile, string>
  workouts: Table<WorkoutRecord, number>
  sets: Table<SetRecord, number>
}

export function createDb(name: string): AppDB {
  const d = new Dexie(name) as AppDB

  d.version(1).stores({
    settings: 'id',
    profile: 'id',
  })

  // Phase 2: Workouts und Saetze. Reine Erweiterung, kein Datenumbau noetig.
  d.version(2).stores({
    workouts: '++id, startedAt',
    sets: '++id, workoutId, exerciseId, loggedAt',
  })

  return d
}

export const db = createDb('workout-rpg')
