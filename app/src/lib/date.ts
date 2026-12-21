/** Kalendertag (Ortszeit) als fortlaufende Zahl. Unabhängig von Sommerzeit. */
export function dayNumber(t: number | Date): number {
  const d = typeof t === 'number' ? new Date(t) : t
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
}

/** Wochentag einer Tageszahl, Montag = 0. */
export const weekdayOf = (day: number) => (((day + 3) % 7) + 7) % 7

/** Montag der Woche, in der dieser Tag liegt. */
export const weekStart = (day: number) => day - weekdayOf(day)
