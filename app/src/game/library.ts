import type { Exercise } from '../config/exercises'

export interface ExerciseDraft {
  name: string
  group: Exercise['group']
  type: 'compound' | 'isolation' | 'core'
  timed: boolean
  stepKg: number
  startKg: number
  /** Körpergewichtsübung: bewegter Anteil in kg, 0 = nein */
  bodyKg: number
}

export const emptyDraft = (): ExerciseDraft => ({
  name: '', group: 'Brust', type: 'compound', timed: false, stepKg: 2.5, startKg: 20, bodyKg: 0,
})

/** Fehlertext oder null. `taken` sind die Namen aller anderen Übungen. */
export function validateDraft(d: ExerciseDraft, taken: readonly string[]): string | null {
  const name = d.name.trim()
  if (name.length < 2) return 'Gib der Übung einen Namen (mindestens 2 Zeichen).'
  if (name.length > 40) return 'Der Name ist zu lang (höchstens 40 Zeichen).'
  if (taken.some((t) => t.trim().toLowerCase() === name.toLowerCase())) return 'Eine Übung mit diesem Namen gibt es schon.'
  if (d.startKg < 0 || d.stepKg < 0 || d.bodyKg < 0) return 'Gewichte dürfen nicht negativ sein.'
  if (d.startKg > 500 || d.bodyKg > 200) return 'Das Gewicht wirkt zu hoch. Bitte prüfen.'
  return null
}

/** Stabile, eindeutige ID aus dem Namen. */
export function makeExerciseId(name: string, taken: ReadonlySet<string>): string {
  const base =
    'eigene-' +
    (name
      .toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'uebung')
  let id = base
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`
  return id
}

export function draftToExercise(id: string, d: ExerciseDraft): Exercise {
  const timed = d.type === 'core' && d.timed
  return {
    id,
    name: d.name.trim(),
    type: d.type,
    group: d.group,
    stepKg: timed ? 0 : d.stepKg,
    startKg: timed ? 0 : d.startKg,
    ...(d.bodyKg > 0 && !timed ? { bodyKg: d.bodyKg } : {}),
    ...(timed ? { timed: true } : {}),
    custom: true,
  }
}

export function exerciseToDraft(x: Exercise): ExerciseDraft {
  return {
    name: x.name,
    group: x.group,
    type: x.type === 'run' ? 'compound' : x.type,
    timed: !!x.timed,
    stepKg: x.stepKg,
    startKg: x.startKg,
    bodyKg: x.bodyKg ?? 0,
  }
}

/** Übungsliste einer Einheit bearbeiten. Alle Funktionen liefern eine neue Liste. */
export const replaceAt = (list: readonly string[], index: number, id: string): string[] => {
  if (index < 0 || index >= list.length) return [...list]
  const next = [...list]
  next[index] = id
  // keine Doppelten: die später stehende Kopie fliegt raus
  return next.filter((x, i) => next.indexOf(x) === i)
}

export const removeAt = (list: readonly string[], index: number): string[] => list.filter((_, i) => i !== index)

export function moveItem(list: readonly string[], index: number, delta: -1 | 1): string[] {
  const to = index + delta
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return [...list]
  const next = [...list]
  ;[next[index], next[to]] = [next[to], next[index]]
  return next
}

export const addUnique = (list: readonly string[], id: string): string[] => (list.includes(id) ? [...list] : [...list, id])
