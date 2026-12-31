import { getExercise } from '../config/exercises'
import { MUSCLES, SETPLAN, trainsOf, type MuscleId } from '../config/muscles'
import type { Goal, SetRecord } from '../db/types'
import { muscleSets, type PlanItem } from './setplan'

export interface MuscleShare {
  id: string
  /** Angerechnete Sätze, Mithelfen zählt halb */
  sets: number
  helps: boolean
}

export interface MuscleState {
  id: MuscleId
  label: string
  /** Sätze in dieser Woche, Mithelfen zählt halb */
  sets: number
  /** Richtwert für eine Woche */
  goal: number
  /** 0 bis 1, so hell leuchtet der Muskel */
  heat: number
  /** Das bringt der Plan in dieser Woche noch */
  ahead: number
  /** Übungen, die ihn trainiert haben, die wichtigste zuerst */
  from: MuscleShare[]
}

/** Was jeder Muskel in einer Woche abbekommen hat und was im Plan noch kommt. */
export function muscleWeek(sets: ReadonlyArray<Pick<SetRecord, 'exerciseId' | 'warmup'>>, planned: readonly PlanItem[], goal: Goal): MuscleState[] {
  const count = new Map<string, number>()
  for (const x of sets) if (!x.warmup) count.set(x.exerciseId, (count.get(x.exerciseId) ?? 0) + 1)
  const items = [...count].map(([id, n]) => ({ id, sets: n }))
  const have = muscleSets(items)
  const next = muscleSets(planned)
  return MUSCLES.map(({ id, label, weekly }) => {
    const target = Math.round(weekly * SETPLAN.goalFactor[goal])
    const n = have.get(id) ?? 0
    const from = items.flatMap((x): MuscleShare[] => {
      const e = getExercise(x.id)
      if (!muscleSets([x]).size) return []
      const t = trainsOf(e)
      if (t.main.includes(id)) return [{ id: x.id, sets: x.sets, helps: false }]
      return t.side?.includes(id) ? [{ id: x.id, sets: x.sets * SETPLAN.helperShare, helps: true }] : []
    }).sort((a, b) => Number(a.helps) - Number(b.helps) || b.sets - a.sets)
    // Leicht gebogen, damit sich halb voll und voll deutlich unterscheiden
    return { id, label, sets: n, goal: target, heat: Math.min(1, n / target) ** 1.25, ahead: next.get(id) ?? 0, from }
  })
}

/** Darunter lohnt sich ein Hinweis. Etwas weniger als der Richtwert wirkt auch schon gut. */
const ENOUGH = 0.6

/** Muskeln, die auch mit dem Rest des Plans am weitesten unter dem Richtwert bleiben. Leer = alles gut versorgt. */
export const roomLeft = (list: readonly MuscleState[], max = 2): MuscleState[] =>
  list.map((m) => ({ m, share: (m.sets + m.ahead) / m.goal })).filter((x) => x.share < ENOUGH)
    .sort((a, b) => a.share - b.share).slice(0, max).map((x) => x.m)
