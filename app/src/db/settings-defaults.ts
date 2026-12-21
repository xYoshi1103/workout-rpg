import { DEFAULT_REST, DEFAULT_SPREAD } from '../config/defaults'
import type { Settings } from './types'

export const DEFAULT_SETTINGS: Settings = {
  id: 'main',
  onboarded: false,
  focus: 'gym',
  goal: 'muscle',
  trainingDays: DEFAULT_SPREAD[4],
  split: 'ppl',
  customSessions: [],
  weightUnit: 'kg',
  distanceUnit: 'km',
  restSeconds: { ...DEFAULT_REST },
  reduceMotion: false,
  haptics: true,
  sound: false,
  lastBackupAt: null,
}
