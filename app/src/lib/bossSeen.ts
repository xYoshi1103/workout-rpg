import { seenPoints } from '../game/season'

/** Merkt sich auf diesem Gerät, welche Treffer schon gezeigt wurden. Reine Anzeige, nichts davon zählt. */
const KEY = 'boss-gesehen'
/** Monats-Boss: Index = Monat, Punkte = Schaden in Prozent */
export const MONTH_KEY = 'monatsboss-gesehen'

export function shownPoints(index: number, points: number, key = KEY): number {
  try {
    return seenPoints(localStorage.getItem(key), index, points)
  } catch {
    return points
  }
}
export function markShown(index: number, points: number, key = KEY): void {
  try {
    localStorage.setItem(key, `${index}:${points}`)
  } catch {
    // Ohne Speicher wird der Hieb beim nächsten Mal eben noch einmal gezeigt
  }
}
