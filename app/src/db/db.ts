import Dexie, { type Table } from 'dexie'
import type { Exercise } from '../config/exercises'
import type {
  AchievementEntry, BodyRecord, ChestRecord, GoalRecord, HaulRecord, MineRecord, PhotoRecord, PlanEntry, RunRecord, SpinRecord, Profile, QuestLogEntry, SetRecord, Settings, TemplateRecord, TreasureRecord, UnlockEntry, WorkoutRecord, XpEntry,
} from './types'

/**
 * DATENBANK-VERSIONIERUNG
 * Regel: Bestehende version()-Bloecke NIE aendern. Neue Tabellen/Indizes immer
 * als neuer Block (version(3), version(4) ...) mit .upgrade() fuer Datenumbau.
 * So zerstoeren Updates nie vorhandene Daten.
 * SCHEMA_VERSION muss immer die hoechste version() sein (ein Test prueft das).
 */
export const SCHEMA_VERSION = 12

export type AppDB = Dexie & {
  settings: Table<Settings, string>
  profile: Table<Profile, string>
  workouts: Table<WorkoutRecord, number>
  sets: Table<SetRecord, number>
  planHistory: Table<PlanEntry, number>
  xpLog: Table<XpEntry, number>
  questLog: Table<QuestLogEntry, string>
  achievements: Table<AchievementEntry, string>
  customExercises: Table<Exercise, string>
  templates: Table<TemplateRecord, string>
  unlocks: Table<UnlockEntry, string>
  goals: Table<GoalRecord, number>
  spins: Table<SpinRecord, string>
  runs: Table<RunRecord, number>
  chests: Table<ChestRecord, string>
  mine: Table<MineRecord, string>
  hauls: Table<HaulRecord, number>
  treasures: Table<TreasureRecord, string>
  photos: Table<PhotoRecord, number>
  body: Table<BodyRecord, number>
}

export function createDb(name: string): AppDB {
  // "relaxed": Chrome muss nicht auf das Zurückschreiben auf den Datenträger warten. Spürbar schneller
  // auf Handys, bei einem Stromausfall im selben Moment ginge höchstens die letzte Eingabe verloren.
  const d = new Dexie(name, { chromeTransactionDurability: 'relaxed' }) as AppDB

  d.version(1).stores({
    settings: 'id',
    profile: 'id',
  })

  // Phase 2: Workouts und Saetze. Reine Erweiterung, kein Datenumbau noetig.
  d.version(2).stores({
    workouts: '++id, startedAt',
    sets: '++id, workoutId, exerciseId, loggedAt',
  })

  // Phase 3: XP-Protokoll und Verlauf der Trainingstage. Alte Workouts bekommen
  // ihre XP beim App-Start nachträglich (backfillXp in progress.ts).
  d.version(3).stores({
    planHistory: 'day',
    xpLog: '++id, at, workoutId, setId',
  })

  // Phase 4: abgeschlossene Quests und freigeschaltete Abzeichen.
  d.version(4).stores({
    questLog: 'id, workoutId, completedAt',
    achievements: 'id, workoutId',
  })

  // Phase 5: eigene Übungen und angepasste Übungslisten je Einheit.
  d.version(5).stores({
    customExercises: 'id',
    templates: 'session',
  })

  // Phase 6: Sammelstücke aus Saisons und Funden. Saisonstand selbst wird immer berechnet.
  d.version(6).stores({
    unlocks: 'id, item, workoutId',
  })

  // Phase 8: persönliche Ziele und Glücksrad-Drehs.
  d.version(7).stores({
    goals: '++id, exerciseId',
    spins: 'id, workoutId',
  })

  // Phase 9: Rekord-Kisten. Karten-Glanz liegt in unlocks ('shine:<Übung>').
  d.version(8).stores({
    chests: 'id, workoutId',
  })

  // Phase 13: Runs (Trainingsblöcke mit Deck und Relikten).
  d.version(9).stores({
    runs: '++id',
  })

  // Phase 16: die Mine. `hauls` = Ausbeute je Workout, `treasures` = Schatz je Kiste. `runs` bleibt nur als Verlauf.
  d.version(10).stores({
    mine: 'id',
    hauls: 'workoutId',
    treasures: 'id',
  })

  // Umbau auf Mine und Programm: Körperfotos. Alle alten Tabellen bleiben, auch die nicht mehr benutzten.
  d.version(11).stores({
    photos: '++id, pose',
  })

  // Körperwerte: Gewicht und Bauchumfang, ein Eintrag je Tag
  d.version(12).stores({
    body: 'day',
  })

  return d
}

export const db = createDb('workout-rpg')
