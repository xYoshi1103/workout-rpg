import { EXERCISES, getExercise } from '../config/exercises'
import { MUSCLES, SETPLAN as P, trainsOf, type MuscleId } from '../config/muscles'
import type { Goal, Settings } from '../db/types'

type Rest = Settings['restSeconds']
export type SetMap = Record<string, number>
export interface PlanItem {
  id: string
  sets: number
  /** Nur Cardio: geplante Minuten */
  min?: number
}

/** Übungen, für die Satzziele berechnet werden. Läufe und Mobility haben eigene Regeln. */
const counts = (id: string) => {
  const e = getExercise(id)
  return e.type !== 'run' && e.group !== 'Mobility'
}

export const fallbackSets = (id: string): number => {
  const e = getExercise(id)
  return e.type === 'run' ? 1 : e.group === 'Mobility' ? P.minSets : P.defaultSets
}

export const clampSets = (n: number): number => Math.min(P.handMax, Math.max(1, Math.round(n)))

/** Sätze je Muskel, Hilfsmuskeln zählen halb. */
export function muscleSets(items: readonly PlanItem[]): Map<MuscleId, number> {
  const out = new Map<MuscleId, number>()
  for (const { id, sets } of items) {
    if (!counts(id)) continue
    const tr = trainsOf(getExercise(id))
    for (const m of tr.main) out.set(m, (out.get(m) ?? 0) + sets)
    for (const m of tr.side ?? []) out.set(m, (out.get(m) ?? 0) + sets * P.helperShare)
  }
  return out
}

/** Ziel je Muskel in EINER Einheit: Wochenziel geteilt durch die Häufigkeit, nie über der Obergrenze. */
export function sessionTarget(m: MuscleId, goal: Goal, perWeek: number): number {
  const weekly = MUSCLES.find((x) => x.id === m)!.weekly * P.goalFactor[goal]
  return Math.min(P.sessionCap, weekly / Math.max(1, perWeek))
}

export const isCardio = (id: string): boolean => getExercise(id).type === 'run'
/** Geplante Minuten einer Cardio-Übung */
export const minutesOf = (x: Pick<PlanItem, 'id' | 'min'>): number => x.min ?? (x.id === 'lauf' ? P.runDefault : P.cardioDefault)
/** Cardio ohne festes Ende */
export const isOpen = (x: Pick<PlanItem, 'id' | 'min'>): boolean => isCardio(x.id) && minutesOf(x) >= P.cardioOpen
export const toSets = (items: readonly PlanItem[]): SetMap => Object.fromEntries(items.map((x) => [x.id, x.sets]))
export const toMinutes = (items: readonly PlanItem[]): SetMap =>
  Object.fromEntries(items.filter((x) => isCardio(x.id) && x.min).map((x) => [x.id, x.min!]))

const setCost = (id: string, rest: Rest) => {
  const e = getExercise(id)
  return P.setSec + (e.type === 'run' ? 0 : rest[e.type])
}

/** Geschätzte Dauer in Minuten, auf 5 gerundet. */
export function planMinutes(items: readonly PlanItem[], rest: Rest): number {
  if (!items.length) return 0
  const sec = items.reduce((a, x) => a + x.sets * (isCardio(x.id) ? minutesOf(x) * 60 : setCost(x.id, rest)), 0)
  const warmup = items.every((x) => isCardio(x.id)) ? 0 : P.warmupMin
  return Math.max(5, Math.round((warmup + sec / 60) / 5) * 5)
}

/**
 * Verteilt Sätze: jede Übung startet mit dem Minimum, danach bekommt immer die Übung den nächsten
 * Satz, deren Hauptmuskel am weitesten vom Ziel weg ist (bei Gleichstand die frühere im Plan).
 */
export function fillSets(
  ids: readonly string[], target: (m: MuscleId) => number, more: (items: readonly PlanItem[], next: string) => boolean,
): PlanItem[] {
  const items = ids.map((id) => ({ id, sets: counts(id) ? P.minSets : fallbackSets(id) }))
  for (;;) {
    const have = muscleSets(items)
    let best: PlanItem | null = null
    let bestGap = 0.001
    for (const x of items) {
      if (!counts(x.id) || x.sets >= P.maxSets || !more(items, x.id)) continue
      const mains = trainsOf(getExercise(x.id)).main
      if (mains.some((m) => (have.get(m) ?? 0) + 1 > P.sessionCap)) continue
      const gap = Math.max(0, ...mains.map((m) => (target(m) > 0 ? (target(m) - (have.get(m) ?? 0)) / target(m) : 0)))
      if (gap > bestGap + 1e-9) {
        best = x
        bestGap = gap
      }
    }
    if (!best) return items
    best.sets++
  }
}

/** Satzziele einer Einheit aus Trainingsziel und Häufigkeit je Muskel. */
export function autoSets(ids: readonly string[], goal: Goal, perWeek: (m: MuscleId) => number): SetMap {
  const items = fillSets(ids, (m) => sessionTarget(m, goal, perWeek(m)),
    (all) => all.reduce((a, x) => a + (counts(x.id) ? x.sets : 0), 0) < P.maxPerSession)
  return Object.fromEntries(items.map((x) => [x.id, x.sets]))
}

/** Wie oft pro Woche kommt jeder Muskel als Hauptmuskel dran? `perWeek` = Trainingstage. */
export function muscleFrequency(rotation: readonly string[], lists: Record<string, readonly string[]>, perWeek: number) {
  const each = rotation.length ? perWeek / rotation.length : 0
  const out = new Map<MuscleId, number>()
  for (const s of rotation) {
    const mains = new Set((lists[s] ?? []).filter(counts).flatMap((id) => trainsOf(getExercise(id)).main))
    for (const m of mains) out.set(m, (out.get(m) ?? 0) + each)
  }
  return (m: MuscleId) => out.get(m) ?? 1
}

/** Leichte Woche: etwa die Hälfte der Sätze. */
export const lightSets = (n: number): number => Math.max(1, Math.ceil(n / 2))

/* ---------- Ablauf im Workout ---------- */

/** Nächste offene Übung nach `from`, danach von vorn. -1 = alles geschafft. */
export function nextOpen(ids: readonly string[], from: number, open: (id: string) => boolean): number {
  for (let k = 1; k < ids.length; k++) {
    const j = (from + k) % ids.length
    if (open(ids[j])) return j
  }
  return -1
}

/** Gerät besetzt: Übung `at` wandert hinter die nächste offene. Ohne andere offene bleibt alles gleich. */
export function postpone(ids: readonly string[], at: number, open: (id: string) => boolean): string[] {
  const j = nextOpen(ids, at, open)
  if (j < 0) return [...ids]
  const next = ids[j]
  const rest = ids.filter((_, k) => k !== at)
  rest.splice(rest.indexOf(next) + 1, 0, ids[at])
  return rest
}

/* ---------- Plan-Generator ---------- */

export interface PlanWish {
  muscles: readonly MuscleId[]
  minutes: number
  /** Wie oft pro Woche dieser Plan trainiert wird */
  perWeek: number
  goal: Goal
  rest: Rest
  /** Cardio-Übungen und die Minuten dafür zusammen. Ohne Muskeln füllt Cardio die ganze Zeit. */
  cardio?: { ids: readonly string[]; minutes: number }
}

export interface GeneratedPlan {
  items: PlanItem[]
  /** Muskeln, die in der Zeit keinen Platz mehr hatten */
  missing: MuscleId[]
}

const MAX_EXERCISES = 8
const TYPE_ORDER = { compound: 0, isolation: 1, core: 2, run: 3 } as const

/** Stellt einen Plan zusammen. `random` liefert 0..1 und sorgt für Abwechslung beim Neumischen. */
export function generatePlan(w: PlanWish, random: () => number): GeneratedPlan {
  const wanted = new Set(w.muscles)
  const target = (m: MuscleId) => (wanted.has(m) ? Math.min(P.sessionCap, sessionTarget(m, w.goal, w.perWeek) * P.generatorRoom) : 0)
  const devices = w.cardio?.ids ?? []
  const cardioTotal = wanted.size ? w.cardio?.minutes ?? 0 : w.minutes
  const open = cardioTotal >= P.cardioOpen
  const each = open ? P.cardioOpen : Math.max(P.cardioMin, Math.floor(cardioTotal / (devices.length || 1) / 5) * 5)
  const cardio: PlanItem[] = devices.map((id) => ({ id, sets: 1, min: each }))
  const budget = (w.minutes - P.warmupMin - (open ? P.cardioDefault : each) * devices.length) * 60
  const time = (items: readonly PlanItem[]) => items.reduce((a, x) => a + x.sets * setCost(x.id, w.rest), 0)
  const pool = EXERCISES.filter((e) => counts(e.id))
    // Nur Übungen, deren Hauptmuskeln alle gewünscht sind
    .filter((e) => trainsOf(e).main.length > 0 && trainsOf(e).main.every((m) => wanted.has(m)))
  // Bliebe für einen Muskel kaum etwas übrig, darf eine Übung auch andere Muskeln treffen (Po: Kniebeuge)
  for (const m of wanted) {
    const kinds = new Set(pool.filter((e) => trainsOf(e).main.includes(m)).map((e) => trainsOf(e).move))
    if (kinds.size < 2) pool.push(...EXERCISES.filter((e) => counts(e.id) && !pool.includes(e) && trainsOf(e).main.includes(m)))
  }

  const picked: string[] = []
  const moves = new Set<string>()
  const base = () => picked.map((id) => ({ id, sets: P.minSets }))
  while (picked.length < MAX_EXERCISES) {
    // Erreichbar mit vollen Sätzen, so kommt eine neue Übung erst dazu, wenn sie gebraucht wird
    const have = muscleSets(picked.map((id) => ({ id, sets: P.maxSets })))
    const gap = (m: MuscleId) => (target(m) - (have.get(m) ?? 0)) / target(m)
    const direct = (m: MuscleId) => picked.some((id) => trainsOf(getExercise(id)).main.includes(m))
    const open = [...wanted].filter((m) => !direct(m) || gap(m) > 0.05)
      .sort((a, b) => Number(direct(a)) - Number(direct(b)) || gap(b) - gap(a))
    let chosen: string | null = null
    for (const m of open) {
      const options = pool
        .filter((e) => trainsOf(e).main.includes(m) && !moves.has(trainsOf(e).move) && !picked.includes(e.id))
        .filter((e) => time([...base(), { id: e.id, sets: P.minSets }]) <= budget)
      if (!options.length) continue
      const score = (id: string) => {
        const e = getExercise(id)
        const fresh = trainsOf(e).main.filter((x) => !direct(x)).length
        return fresh * 2 + (!direct(m) && (e.type === 'compound') === !have.get(m) ? 2 : 0) + random() * 1.5
      }
      chosen = options.map((e) => ({ id: e.id, s: score(e.id) })).sort((a, b) => b.s - a.s)[0].id
      break
    }
    if (!chosen) break
    picked.push(chosen)
    moves.add(trainsOf(getExercise(chosen)).move)
  }

  // Schwere Grundübungen zuerst, Bauch zuletzt. Innerhalb davon bleibt die Reihenfolge.
  const ids = [...picked].sort((a, b) => TYPE_ORDER[getExercise(a).type] - TYPE_ORDER[getExercise(b).type])
  const items = fillSets(ids, target, (all, next) => time(all) + setCost(next, w.rest) <= budget)
  const got = muscleSets(items)
  // Cardio zuletzt, damit die Kraft für die schweren Sätze reicht
  return { items: [...items, ...cardio], missing: [...wanted].filter((m) => !got.get(m)) }
}

export const planName = (muscles: readonly MuscleId[], cardio = false): string => {
  const names = MUSCLES.filter((m) => muscles.includes(m.id)).map((m) => m.label)
  const text = names.length === MUSCLES.length ? 'Alles' : names.length > 3 ? `${names.slice(0, 2).join(', ')} und mehr` : names.join(', ')
  return !cardio ? text : text ? `${text} + Cardio` : 'Cardio'
}
