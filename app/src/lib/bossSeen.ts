import { seenPoints } from '../game/season'

/** Merkt sich auf diesem Gerät, welche Treffer schon gezeigt wurden. Reine Anzeige, nichts davon zählt. */
const KEY = 'boss-gesehen'

export function shownPoints(index: number, points: number): number {
  try {
    return seenPoints(localStorage.getItem(KEY), index, points)
  } catch {
    return points
  }
}
export function markShown(index: number, points: number): void {
  try {
    localStorage.setItem(KEY, `${index}:${points}`)
  } catch {
    // Ohne Speicher wird der Hieb beim nächsten Mal eben noch einmal gezeigt
  }
}
