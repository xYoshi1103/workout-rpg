import { DISCIPLINE, HIGH_REP, STATS, STAT_CURVE_EXP, type StatId } from '../config/balance'
import { getExercise } from '../config/exercises'
import type { SetRecord } from '../db/types'

export type StatPoints = Record<StatId, number>
export const STAT_IDS = Object.keys(STATS) as StatId[]
export const emptyPoints = (): StatPoints => ({ kraft: 0, ausdauer: 0, beweglichkeit: 0, disziplin: 0 })

/** Welche Stats eine Übung füttert (Anteil der Satz-XP). */
export function statFeed(exerciseId: string): Partial<Record<StatId, number>> {
  const e = getExercise(exerciseId)
  if (e.type === 'run') return { ausdauer: 1 }
  if (e.group === 'Mobility') return { beweglichkeit: 1 }
  if (e.type === 'compound') return { kraft: 1 }
  if (e.type === 'isolation') return { kraft: 0.7 }
  return { kraft: 0.4 }
}

/** Punkte, die ein Satz mit `setXp` Basis-XP auf die Stats zahlt. Aufwärmsätze zählen nicht. */
export function setStatPoints(set: Pick<SetRecord, 'exerciseId' | 'reps' | 'warmup' | 'distanceKm'>, setXp: number): StatPoints {
  const p = emptyPoints()
  if (set.warmup || setXp <= 0) return p
  for (const [stat, share] of Object.entries(statFeed(set.exerciseId)) as [StatId, number][]) p[stat] += setXp * share
  const e = getExercise(set.exerciseId)
  if (!set.distanceKm && e.group !== 'Mobility' && set.reps >= HIGH_REP.fromReps) p.ausdauer += setXp * HIGH_REP.share
  return p
}

export const disciplinePoints = (countedWorkouts: number, questsDone: number, bestStreakDays: number) =>
  countedWorkouts * DISCIPLINE.perWorkout + questsDone * DISCIPLINE.perQuest + bestStreakDays * DISCIPLINE.perBestStreakDay

/** Anzeigewert 0 bis 99 mit abnehmendem Ertrag (kontinuierlich, für Zuwachs-Anzeigen). */
export const statValueExact = (stat: StatId, points: number) =>
  99 * (1 - Math.exp(-Math.pow(Math.max(0, points) / STATS[stat].scale, STAT_CURVE_EXP)))
/** Anzeige mit einer Nachkommastelle (abgerundet), damit auch kleine Fortschritte sichtbar sind. */
export const statValue = (stat: StatId, points: number) => Math.floor(statValueExact(stat, points) * 10) / 10
