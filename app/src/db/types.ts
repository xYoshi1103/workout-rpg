export type Focus = 'gym' | 'run' | 'both'
export type Goal = 'muscle' | 'endurance' | 'maintain'
export type SplitId = 'ppl' | 'fullbody' | 'upperlower' | 'custom'
export type WeightUnit = 'kg' | 'lb'
export type DistanceUnit = 'km' | 'mi'
export type ExerciseType = 'compound' | 'isolation' | 'core' | 'run'

export interface Settings {
  id: 'main'
  onboarded: boolean
  focus: Focus
  goal: Goal
  /** Wochentage, Montag = 0 */
  trainingDays: number[]
  split: SplitId
  customSessions: string[]
  weightUnit: WeightUnit
  distanceUnit: DistanceUnit
  restSeconds: { compound: number; isolation: number; core: number }
  reduceMotion: boolean
  haptics: boolean
  sound: boolean
  /** Zeitpunkt des letzten JSON-Backups (ms) */
  lastBackupAt: number | null
}

/** Spielstand. Wird von Einstellungen NIE angefasst. */
export interface Profile {
  id: 'main'
  xp: number
  createdAt: number
}

export interface WorkoutRecord {
  id?: number
  startedAt: number
  /** gesetzt = abgeschlossen; fehlt = laeuft noch */
  endedAt?: number
  session: string
  /** Reihenfolge der Uebungen (IDs aus der Bibliothek) */
  exerciseIds: string[]
}

/** Ein Satz (Gym) oder ein Lauf (Distanz + Zeit). Gewicht immer in kg gespeichert. */
export interface SetRecord {
  id?: number
  workoutId: number
  exerciseId: string
  loggedAt: number
  warmup: boolean
  weightKg: number
  reps: number
  distanceKm?: number
  durationSec?: number
}
