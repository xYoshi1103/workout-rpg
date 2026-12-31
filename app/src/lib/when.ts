import { WEEKDAYS_LONG } from '../config/defaults'
import { dateOfDay, weekdayOf } from './date'

/** „Heute“, „Morgen“, „Am Montag“ oder „Am 12. Januar“ */
export function whenText(day: number, today: number): string {
  const d = day - today
  if (d <= 0) return 'Heute'
  if (d === 1) return 'Morgen'
  if (d < 7) return `Am ${WEEKDAYS_LONG[weekdayOf(day)]}`
  return `Am ${dateOfDay(day).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}`
}
