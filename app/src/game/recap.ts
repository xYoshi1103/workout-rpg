import { getExercise } from '../config/exercises'
import type { BodyRecord, PhotoRecord, Pose, SetRecord, WorkoutRecord } from '../db/types'
import { bodyPoints, valueNear } from './body'
import { lifts, type LiftUnit } from './lifts'
import { programOf, slotsOf } from './program'
import { isEndurance, setVolume } from './strength'

/** half = Halbzeit, full = der ganze Plan */
export type RecapKind = 'half' | 'full'
export interface RecapRef { run: number; id?: string; kind: RecapKind; at: number }
export const recapKey = (r: Pick<RecapRef, 'run' | 'kind'>) => `${r.run}:${r.kind}`

const lastWeek = (id: string | undefined, kind: RecapKind) => (kind === 'full' ? programOf(id).weeks : Math.floor(programOf(id).weeks / 2))
/** Trainings dieses Durchgangs bis zum Ende des Rückblicks */
const part = (workouts: readonly WorkoutRecord[], run: number, kind: RecapKind) =>
  workouts.filter((w) => {
    if (w.program?.run !== run || !w.endedAt) return false
    const slot = slotsOf(programOf(w.program.id))[w.program.slot]
    return !!slot && slot.week <= lastWeek(w.program.id, kind)
  })

/** Alle fertigen Rückblicke, der neueste zuerst. Fertig heißt: Jedes Training dieser Wochen ist geschafft. */
export function openRecaps(workouts: readonly WorkoutRecord[]): RecapRef[] {
  const out: RecapRef[] = []
  for (const run of new Set(workouts.flatMap((w) => (w.program ? [w.program.run] : [])))) {
    const id = workouts.find((w) => w.program?.run === run)!.program!.id
    for (const kind of ['half', 'full'] as const) {
      const mine = part(workouts, run, kind).filter((w) => w.counted)
      const have = new Set(mine.map((w) => w.program!.slot))
      if (slotsOf(programOf(id)).some((s) => s.week <= lastWeek(id, kind) && !have.has(s.index))) continue
      // Der Moment, in dem das letzte fehlende Training dazukam
      const first = new Map<number, number>()
      for (const w of mine) first.set(w.program!.slot, Math.min(first.get(w.program!.slot) ?? Infinity, w.endedAt!))
      out.push({ run, ...(id && { id }), kind, at: Math.max(...first.values()) })
    }
  }
  return out.sort((a, b) => b.at - a.at || (a.kind === 'full' ? -1 : 1))
}

export interface Gain { id: string; unit: LiftUnit; from: number; to: number; pct: number }
export interface Recap {
  kind: RecapKind
  /** Wochen, die der Rückblick umfasst, und wie viele der Plan hat */
  weeks: number
  of: number
  name: string
  workouts: number
  sets: number
  minutes: number
  volumeKg: number
  /** Bewegt in der ersten Woche */
  firstWeekKg: number
  gains: Gain[]
  /** Trainings einer Übung, in denen du so gut warst wie nie zuvor */
  records: number
  recordLifts: number
  heaviest: SetRecord | null
  exerciseIds: string[]
  from: number
  to: number
}

/** Länger zählt ein Training nicht, sonst verfälscht ein vergessenes „Beenden“ die Zeit */
const MAX_MIN = 180

export function recapOf(workouts: readonly WorkoutRecord[], sets: readonly SetRecord[], run: number, kind: RecapKind): Recap | null {
  const mine = part(workouts, run, kind).sort((a, b) => a.startedAt - b.startedAt)
  if (!mine.length) return null
  const id = mine[0].program!.id, plan = programOf(id), slots = slotsOf(plan)
  const ids = new Set(mine.map((w) => w.id!)), week1 = new Set(mine.filter((w) => slots[w.program!.slot].week === 1).map((w) => w.id!))
  const own = sets.filter((s) => !s.warmup && ids.has(s.workoutId))
  const load = (list: readonly SetRecord[]) => list.reduce((a, s) => a + setVolume(s.weightKg, s.reps), 0)

  const gains = lifts(own).flatMap((l): Gain[] => {
    if ((l.unit !== 'kg' && l.unit !== 'reps') || l.days.length < 2 || l.bestGain <= 0) return []
    return [{ id: l.id, unit: l.unit, from: l.days[0].value, to: l.best.value, pct: l.bestGain / l.days[0].value }]
  })
  // Große Übungen zuerst: 10 kg mehr bei der Kniebeuge sind mehr wert als 2 kg beim Seitheben oder zehn Situps mehr
  const WEIGHT = { compound: 3, isolation: 1, core: 0.2, run: 0 }
  const rank = (g: Gain) => g.pct * WEIGHT[getExercise(g.id).type] * (g.unit === 'reps' ? 0.3 : 1)
  gains.sort((a, b) => rank(b) - rank(a) || b.to - a.to)

  // Rekord heißt besser als je zuvor, deshalb zählen auch die Trainings vor dem Plan
  const end = mine[mine.length - 1].endedAt!
  const best = lifts(sets.filter((s) => s.loggedAt <= end)).map((l) => l.days.filter((d) => d.record && ids.has(d.workoutId)).length).filter(Boolean)
  const heavy = own.filter((s) => s.weightKg > 0 && !getExercise(s.exerciseId).bodyKg)

  return {
    kind, weeks: lastWeek(id, kind), of: plan.weeks, name: plan.name,
    workouts: new Set(mine.filter((w) => w.counted).map((w) => w.program!.slot)).size,
    sets: own.filter((s) => !isEndurance(s)).length,
    minutes: Math.round(mine.reduce((a, w) => a + Math.min(MAX_MIN, (w.endedAt! - w.startedAt) / 60000), 0)),
    volumeKg: load(own), firstWeekKg: load(own.filter((s) => week1.has(s.workoutId))),
    gains: gains.slice(0, 3),
    records: best.reduce((a, b) => a + b, 0), recordLifts: best.length,
    heaviest: heavy.length ? heavy.reduce((a, b) => (b.weightKg > a.weightKg || (b.weightKg === a.weightKg && b.reps > a.reps) ? b : a)) : null,
    exerciseIds: [...new Set(own.map((s) => s.exerciseId))],
    from: mine[0].startedAt, to: end,
  }
}

const DAY = 86400000
const ORDER: readonly Pose[] = ['front', 'side', 'back', 'legs']
/** Vorher und Nachher derselben Ansicht, mindestens zwei Wochen auseinander. Nur eins da: `after` fehlt. */
export function recapPhotos(photos: readonly PhotoRecord[], from: number, to: number): { before: PhotoRecord; after?: PhotoRecord } | null {
  const near = photos.filter((p) => p.takenAt >= from - 14 * DAY && p.takenAt <= to + 28 * DAY).sort((a, b) => a.takenAt - b.takenAt)
  let single: PhotoRecord | undefined
  for (const pose of ORDER) {
    const list = near.filter((p) => p.pose === pose), first = list[0], last = list[list.length - 1]
    if (!first) continue
    if (last.takenAt - first.takenAt >= 14 * DAY) return { before: first, after: last }
    single ??= first
  }
  return single ? { before: single } : null
}

/** Veränderung von Gewicht (kg) und Bauch (cm), wenn zu Beginn und am Ende gemessen wurde */
export function recapBody(list: readonly BodyRecord[], fromDay: number, toDay: number): { weightKg: number | null; waistCm: number | null } {
  const diff = (kind: 'weight' | 'waist') => {
    const p = bodyPoints(list, kind), a = valueNear(p, fromDay, 10), b = valueNear(p, toDay, 10)
    return a == null || b == null ? null : b - a
  }
  return { weightKg: diff('weight'), waistCm: diff('waist') }
}
