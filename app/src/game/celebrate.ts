import type { PersonalRecord } from './pr'

/**
 * Rekorde mehrerer Sätze zu einem je Art: der beste Wert gegen den Stand vor der Übung.
 * Bei der Pace ist weniger besser. Die Reihenfolge bleibt die des ersten Auftretens.
 */
export function bestRecords(lists: readonly (readonly PersonalRecord[])[]): PersonalRecord[] {
  const out = new Map<PersonalRecord['type'], PersonalRecord>()
  for (const pr of lists.flat()) {
    const old = out.get(pr.type)
    if (!old) out.set(pr.type, { ...pr })
    else if (pr.type === 'pace' ? pr.value < old.value : pr.value > old.value) old.value = pr.value
  }
  return [...out.values()]
}

/** Härte des Blocks nach jedem der `swings` Hiebe, gleichmäßig von `before` bis `after`. */
export const strikeSteps = (before: number, after: number, swings: number): number[] =>
  Array.from({ length: swings }, (_, k) => before + Math.round(((after - before) * (k + 1)) / swings))
