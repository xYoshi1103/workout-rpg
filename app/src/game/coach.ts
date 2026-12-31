import { allExercises, getExercise, type Exercise } from '../config/exercises'
import { trainsOf } from '../config/muscles'
import type { CoachChoice, SetRecord, WorkoutRecord } from '../db/types'
import { blockOf, programOf, slotsOf } from './program'
import { epley1RM } from './strength'

export const COACH = {
  /** So viele Trainings ohne besseren Satz, bevor die App etwas vorschlägt */
  stuck: 3,
  /** Nach so vielen Tagen ohne die Übung beginnt der Vergleich neu */
  breakDays: 21,
  /** Ganz anderer Bereich an Wiederholungen: nicht vergleichbar */
  repsApart: 4,
  /** Ein leichterer Satz mit vielen Wiederholungen zählt nur, wenn er fast so schwer war wie der beste */
  close: 0.93,
  /** Längere Pause in Sekunden */
  extraRest: 60,
  /** Verliert man bei gleichem Gewicht so viele Wiederholungen, fehlt eher Pause als Kraft */
  dropOff: 3,
  /** So lange dieselbe kleine Übung: Abwechslung hilft am ehesten. Grundübungen baut man lieber neu auf. */
  longRun: 9,
} as const

export type CoachIdea = Exclude<CoachChoice['kind'], 'keep'>
export interface Stall {
  /** Trainings ohne besseren Satz */
  sessions: number
  /** Bester Satz des letzten Trainings */
  set: SetRecord
  /** Passende Vorschläge, der beste zuerst */
  ideas: CoachIdea[]
  /** Wiederholungen fallen von Satz zu Satz stark ab */
  fades: boolean
}

/** Leichte Woche eines Plans: da soll es gar nicht vorangehen */
export function isLight(w: Pick<WorkoutRecord, 'program'>): boolean {
  if (!w.program) return false
  const p = programOf(w.program.id), slot = slotsOf(p)[w.program.slot]
  return !!slot && !!blockOf(p, slot.week).light
}

const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / list.length

/**
 * Geht es bei dieser Übung seit mehreren Trainings nicht voran? null = alles gut oder zu wenig Daten.
 * `sets`: Verlauf dieser Übung ohne das laufende Training. `since`: ab hier zählt es neu (letzte Entscheidung).
 */
export function findStall(id: string, sets: readonly SetRecord[], x: { since?: number; light?: ReadonlySet<number>; now?: number } = {}): Stall | null {
  const e = getExercise(id)
  if (e.type === 'run' || e.timed || e.group === 'Mobility') return null
  const byDay = new Map<number, SetRecord[]>()
  for (const s of sets) {
    if (s.exerciseId !== id || s.warmup || s.reps <= 0 || s.loggedAt < (x.since ?? 0) || x.light?.has(s.workoutId)) continue
    byDay.set(s.workoutId, [...(byDay.get(s.workoutId) ?? []), s])
  }
  const all = [...byDay.values()].map((d) => d.sort((a, b) => a.loggedAt - b.loggedAt)).sort((a, b) => a[0].loggedAt - b[0].loggedAt)
  const last = all[all.length - 1]
  const tooLong = (from: number, to: number) => to - from > COACH.breakDays * 86400000
  if (!last || tooLong(last[0].loggedAt, x.now ?? last[0].loggedAt)) return null

  // Rückwärts nur so weit, wie die Trainings vergleichbar sind
  const days = [last]
  const reps = mean(last.map((s) => s.reps))
  for (let k = all.length - 2; k >= 0; k--) {
    if (tooLong(all[k][0].loggedAt, days[0][0].loggedAt) || Math.abs(mean(all[k].map((s) => s.reps)) - reps) > COACH.repsApart) break
    days.unshift(all[k])
  }

  const power = (s: SetRecord) => (s.weightKg + (e.bodyKg ?? 0) > 0 ? epley1RM(s.weightKg + (e.bodyKg ?? 0), s.reps) : s.reps)
  const seen: SetRecord[] = []
  let sessions = 0
  days.forEach((d, k) => {
    const top = Math.max(0, ...seen.map(power))
    const better = d.some((s) => power(s) >= top * COACH.close && !seen.some((o) => o.weightKg >= s.weightKg && o.reps >= s.reps))
    sessions = k === 0 || better ? 0 : sessions + 1
    seen.push(...d)
  })
  if (sessions < COACH.stuck) return null

  // Abfall je Training: erster gegen letzten Satz mit demselben Gewicht
  const drops = days.slice(-COACH.stuck).map((d) => {
    const same = d.filter((s) => s.weightKg === d[0].weightKg)
    return same[0].reps - same[same.length - 1].reps
  })
  const fades = mean(drops) >= COACH.dropOff
  const set = last.reduce((a, b) => (power(b) > power(a) ? b : a))
  const ideas: CoachIdea[] = set.weightKg > e.stepKg && e.stepKg > 0 ? ['less', 'swap', 'rest'] : ['rest', 'swap']
  const first: CoachIdea = fades ? 'rest' : days.length >= COACH.longRun && e.type !== 'compound' ? 'swap' : ideas[0]
  return { sessions, set, fades, ideas: [first, ...ideas.filter((i) => i !== first)] }
}

/** Übungen, die dasselbe trainieren: erst dieselbe Bewegung, dann derselbe Muskel */
export function similar(id: string, taken: readonly string[], n = 4): Exercise[] {
  const e = getExercise(id), t = trainsOf(e)
  const rank = (x: Exercise) => {
    const o = trainsOf(x)
    if (o.main[0] !== t.main[0] || x.type !== e.type || !!x.timed !== !!e.timed) return 9
    return (o.move === t.move ? 0 : 1) + (o.main.length === t.main.length ? 0 : 0.5)
  }
  return allExercises().filter((x) => x.id !== id && !taken.includes(x.id) && rank(x) < 9).sort((a, b) => rank(a) - rank(b)).slice(0, n)
}
