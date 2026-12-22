import { STANDARD_LEVELS, STANDARDS } from '../config/standards'

export interface StandardState {
  /** 0 = Einsteiger ... 4 = Elite */
  level: number
  name: string
  /** 1RM geteilt durch Körpergewicht */
  ratio: number
  /** kg für die nächste Stufe, null bei Elite */
  nextKg: number | null
  nextName: string | null
  /** Fortschritt innerhalb der aktuellen Stufe, 0 bis 1 */
  progress: number
}

export const hasStandard = (exerciseId: string): boolean => exerciseId in STANDARDS

/** Einstufung eines geschätzten 1RM. null = für diese Übung gibt es keinen Richtwert. */
export function standardFor(exerciseId: string, oneRmKg: number, bodyKg: number): StandardState | null {
  const t = STANDARDS[exerciseId]
  if (!t || bodyKg <= 0) return null
  const ratio = oneRmKg / bodyKg
  const level = t.filter((x) => ratio >= x).length
  const from = level === 0 ? 0 : t[level - 1]
  const to = level >= t.length ? null : t[level]
  return {
    level,
    name: STANDARD_LEVELS[level],
    ratio,
    nextKg: to == null ? null : to * bodyKg,
    nextName: to == null ? null : STANDARD_LEVELS[level + 1],
    progress: to == null ? 1 : Math.max(0, Math.min(1, (ratio - from) / (to - from))),
  }
}
