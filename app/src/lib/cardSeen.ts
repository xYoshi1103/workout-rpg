/** Welchen Rang jede Karte beim letzten Ansehen hatte, damit ein Aufstieg nur einmal gefeiert wird. */
const KEY = 'karten-gesehen'

export function seenRanks(): Record<string, number> | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Record<string, number>) : null
  } catch {
    return null
  }
}

export function saveRanks(ranks: Record<string, number>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ranks))
  } catch {
    // Ohne Speicher wird der Aufstieg erneut gezeigt
  }
}
