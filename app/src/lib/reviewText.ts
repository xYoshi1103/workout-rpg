import type { Period } from '../game/review'
import { dateOfDay } from './date'

export const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
export const REVIEW_NAME = { week: 'Wochenrückblick', month: 'Monatsrückblick', year: 'Jahresrückblick' } as const
/** Bezug auf den Zeitraum davor */
export const BEFORE = { week: 'Woche davor', month: 'Vormonat', year: 'Vorjahr' } as const

const f = (day: number, o: Intl.DateTimeFormatOptions) => dateOfDay(day).toLocaleDateString('de-DE', o)

/** "15. Dez. bis 21. Dez.", "Dezember 2026", "2026" */
export function periodLabel(p: Period): string {
  if (p.kind === 'year') return String(dateOfDay(p.start).getFullYear())
  if (p.kind === 'month') return f(p.start, { month: 'long', year: 'numeric' })
  return `${f(p.start, { day: 'numeric', month: 'short' })} bis ${f(p.end - 1, { day: 'numeric', month: 'short' })}`
}

export function formatHours(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} Min.`
  const h = Math.round((minutes / 60) * 10) / 10
  return `${h.toLocaleString('de-DE')} ${h === 1 ? 'Stunde' : 'Stunden'}`
}
