import type { SplitId } from '../db/types'

/** Wochentage, Montag = 0 ... Sonntag = 6 */
export const WEEKDAYS_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] as const
export const WEEKDAYS_LONG = [
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
  'Sonntag',
] as const

/** Sinnvolle Standard-Verteilung, wenn man die Anzahl Trainingstage waehlt. */
export const DEFAULT_SPREAD: Record<number, number[]> = {
  1: [2],
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6],
}

export interface SplitDef {
  id: SplitId
  label: string
  hint: string
  sessions: string[]
}

export const SPLITS: SplitDef[] = [
  { id: 'ppl', label: 'Push / Pull / Beine', hint: '3er-Rotation', sessions: ['Push', 'Pull', 'Beine'] },
  { id: 'fullbody', label: 'Ganzkörper', hint: 'Jedes Mal alles', sessions: ['Ganzkörper'] },
  { id: 'upperlower', label: 'Ober- / Unterkörper', hint: '2er-Rotation', sessions: ['Oberkörper', 'Unterkörper'] },
  { id: 'custom', label: 'Eigener Split', hint: 'Namen selbst festlegen', sessions: [] },
]

/** Standard-Pausen in Sekunden je Uebungstyp (Rest-Timer). */
export const DEFAULT_REST = { compound: 150, isolation: 75, core: 60 }
