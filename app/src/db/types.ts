export type Focus = 'gym' | 'run' | 'both'
export type Goal = 'muscle' | 'endurance' | 'maintain'
export type SplitId = 'ppl' | 'fullbody' | 'upperlower' | 'custom'
export type WeightUnit = 'kg' | 'lb'
export type DistanceUnit = 'km' | 'mi'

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
}

/** Spielstand. Wird von Einstellungen NIE angefasst. */
export interface Profile {
  id: 'main'
  xp: number
  createdAt: number
}
