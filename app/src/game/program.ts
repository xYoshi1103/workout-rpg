import { MAX_PER_WEEK, PROGRAMS, SECONDS_PER_SET, type Program } from '../config/program'
import { REP_RANGES } from '../config/balance'
import type { Exercise } from '../config/exercises'
import type { SetPlan, SetRecord, Settings, WorkoutRecord } from '../db/types'
import { epley1RM } from './strength'

/** Liest "10-12@90 8-10s@60 …" */
export function parseSets(text: string): SetPlan[] {
  return text.split(' ').map((part) => {
    const [what, rest] = part.split('@')
    const base = { rest: Number(rest) }
    if (what === 'frei') return { ...base, lo: 0, hi: 0, kind: 'free' as const }
    if (what.startsWith('max')) return { ...base, lo: 1, hi: Number(what.slice(3)), kind: 'max' as const }
    const kind = what.endsWith('s') ? { kind: 'side' as const } : what.endsWith('t') ? { kind: 'time' as const } : {}
    const [lo, hi = lo] = what.replace(/[st]$/, '').split('-').map(Number)
    return { ...base, lo, hi, ...kind }
  })
}

export interface Slot {
  /** Nummer im Programm, ab 0 */
  index: number
  week: number
  session: string
  /** Geplanter Tag ab Programmstart, ab 0 */
  offset: number
}

/** Plan zu einer Kennung. Ohne Kennung ist es das 10-Wochen-Programm. */
export const programOf = (id?: string): Program => PROGRAMS.find((p) => p.id === id) ?? PROGRAMS[0]

export const blockOf = (p: Program, week: number) => p.blocks.find((b) => week >= b.weeks[0] && week <= b.weeks[1]) ?? p.blocks[p.blocks.length - 1]

const cache = new Map<string, readonly Slot[]>()
/** Alle Einheiten eines Plans in Reihenfolge. Bei `rolling` laufen sie fortlaufend weiter, sonst beginnt jede Woche vorn. */
export function slotsOf(p: Program): readonly Slot[] {
  const known = cache.get(p.id)
  if (known) return known
  const out: Slot[] = []
  let roll = 0
  for (let week = 1; week <= p.weeks; week++) {
    const b = blockOf(p, week), names = Object.keys(b.sessions)
    let inWeek = 0
    b.days.forEach((on, day) => {
      if (on) out.push({ index: out.length, week, session: names[(b.rolling ? roll++ : inWeek++) % names.length], offset: (week - 1) * 7 + day })
    })
  }
  cache.set(p.id, out)
  return out
}
export const daysIn = (p: Program, week: number) => slotsOf(p).filter((s) => s.week === week).length

/** Kurzer Name für schmale Stellen */
export const shortSession = (name: string) => name.replace('Ganzkörper', 'Ganz')

export interface PlannedExercise {
  id: string
  sets: SetPlan[]
}
export const exercisesOf = (p: Program, week: number, session: string): PlannedExercise[] =>
  (blockOf(p, week).sessions[session] ?? []).map(([id, sets]) => ({ id, sets: parseSets(sets) }))

/** Ersetzt getauschte Übungen. Steht die neue schon in der Einheit, bleibt die alte. */
export const withSwaps = (list: PlannedExercise[], swaps: Record<string, string> = {}): PlannedExercise[] =>
  list.map((x) => {
    const to = swaps[x.id]
    return to && !list.some((o) => o.id === to) ? { ...x, id: to } : x
  })

/** Geschätzte Dauer in Minuten mit Aufwärmen, auf 5 gerundet */
export const sessionMinutes = (list: readonly PlannedExercise[]) =>
  Math.round((5 + list.reduce((a, x) => a + x.sets.reduce((b, s) => b + SECONDS_PER_SET + s.rest, 0), 0) / 60) / 5) * 5

/* ---------- Ablauf ---------- */

export interface ProgramStart {
  /** Welcher Plan, fehlt = 10-Wochen-Programm */
  id?: string
  /** Kennung dieses Durchgangs (Zeitpunkt des Starts) */
  run: number
  /** Tageszahl der ersten Einheit */
  day: number
  /** Für diesen Durchgang ersetzte Übungen: alte → neue */
  swaps?: Record<string, string>
}
export interface DoneSlot {
  slot: number
  day: number
}

/** Erledigte Einheiten dieses Durchgangs, jede nur einmal */
export function doneSlots(workouts: readonly WorkoutRecord[], run: number, dayOf: (at: number) => number): DoneSlot[] {
  const out = new Map<number, number>()
  for (const w of workouts) if (w.program?.run === run && w.counted) out.set(w.program.slot, dayOf(w.startedAt))
  return [...out].map(([slot, day]) => ({ slot, day })).sort((a, b) => a.slot - b.slot)
}

export interface Schedule {
  /** Nächste offene Einheit. null = Programm geschafft */
  next: Slot | null
  /** Tag der nächsten Einheit (nie in der Vergangenheit) */
  nextDay: number
  /** Voraussichtliche Einheit je Tag, ab heute */
  days: Map<number, Slot>
  done: number
}

/**
 * Verteilt die offenen Einheiten auf Tage. Der Abstand zur vorigen Einheit bleibt wie im Programm:
 * Wer einen Tag auslässt, verschiebt alles danach, es fällt nichts weg.
 */
export function schedule(start: ProgramStart, done: readonly DoneSlot[], today: number): Schedule {
  const have = new Map(done.map((d) => [d.slot, d.day]))
  const all = slotsOf(programOf(start.id))
  const open = all.filter((s) => !have.has(s.index))
  const last = done.reduce<DoneSlot | null>((a, d) => (!a || d.day >= a.day ? d : a), null)
  const days = new Map<number, Slot>()
  let day = -Infinity
  let prev: Slot | null = null
  for (const s of open) {
    const gap: number = prev ? Math.max(1, s.offset - prev.offset) : 0
    if (prev) day += gap
    else day = last ? last.day + Math.max(1, s.offset - all[last.slot].offset) : start.day + s.offset - all[0].offset
    day = Math.max(day, today)
    // Heute schon trainiert: die nächste Einheit ist frühestens morgen dran
    if (last && day <= last.day) day = last.day + 1
    days.set(day, s)
    prev = s
  }
  return { next: open[0] ?? null, nextDay: open.length ? [...days.keys()][0] : today, days, done: have.size }
}

/** Volle Programmwochen über alle Durchgänge */
export function fullWeeks(workouts: readonly WorkoutRecord[]): number {
  const seen = new Map<string, { slots: Set<number>; need: number }>()
  for (const w of workouts) {
    if (!w.program || !w.counted) continue
    const p = programOf(w.program.id), slot = slotsOf(p)[w.program.slot]
    if (!slot) continue
    const key = `${w.program.run}:${slot.week}`
    const e = seen.get(key) ?? { slots: new Set<number>(), need: daysIn(p, slot.week) }
    e.slots.add(w.program.slot)
    seen.set(key, e)
  }
  return [...seen.values()].filter((e) => e.slots.size >= e.need).length
}

/** Bringt eine Programm-Einheit heute volles Erz? Höchstens eine am Tag und so viele in sieben Tagen, wie das Programm vorsieht. */
export const inBudget = (pastDays: readonly number[], today: number) =>
  !pastDays.includes(today) && pastDays.filter((d) => d > today - 7 && d < today).length < MAX_PER_WEEK

/* ---------- Vorschlag je Satz ---------- */

type Done = Pick<SetRecord, 'weightKg' | 'reps'>
export interface SetAdvice extends Done {
  /** lighter-now: der vorige Satz heute war zu schwer */
  kind: 'more-weight' | 'more-reps' | 'hold' | 'less-weight' | 'lighter-now' | 'start'
}

/** Gewicht, das bei diesen Wiederholungen etwa geht, auf Schritte abgerundet */
function weightFor(from: Done, reps: number, stepKg: number, bodyKg: number): number {
  const max = epley1RM(from.weightKg + bodyKg, from.reps)
  const kg = max / (1 + reps / 30) - bodyKg
  return stepKg > 0 ? Math.max(0, Math.floor(kg / stepKg + 1e-6) * stepKg) : 0
}

/**
 * Was ist im nächsten Satz dran?
 * `last` = derselbe Satz vom letzten Mal, `before` = der vorige Satz heute, `startKg` = ohne jede Erfahrung.
 * Oben im Bereich angekommen: mehr Gewicht. Sonst eine Wiederholung mehr.
 * War der vorige Satz heute deutlich zu schwer, wird der nächste leichter.
 */
export function adviseSet(p: SetPlan, x: AdviceInput): SetAdvice {
  const a = x.ease ? easier(p, x) : advise(p, x)
  const { last, before, beforePlan = p, stepKg, bodyKg = 0 } = x
  // Heute lief es schon besser als gedacht: nicht wieder leichter werden
  if (!p.kind && last && before && before.reps >= p.lo && before.weightKg > a.weightKg) return { weightKg: before.weightKg, reps: before.reps >= p.hi ? p.lo : before.reps, kind: 'more-weight' }
  const counted = (k: SetPlan['kind']) => !k || k === 'side'
  if (last && before && counted(p.kind) && counted(beforePlan.kind) && stepKg > 0 && before.weightKg > 0 && before.reps < beforePlan.lo - 1) {
    const kg = weightFor(before, p.lo, stepKg, bodyKg)
    if (kg < a.weightKg) return { weightKg: kg, reps: p.lo, kind: 'lighter-now' }
  }
  return a
}

/** Neu aufbauen: ein Zehntel weniger als zuletzt, dafür oben im Bereich */
function easier(p: SetPlan, x: AdviceInput): SetAdvice {
  const a = advise(p, x), { last, stepKg } = x
  if (!last || last.weightKg <= stepKg || stepKg <= 0 || p.kind === 'time' || p.kind === 'free') return a
  const from = a.kind === 'more-weight' ? last.weightKg : a.weightKg
  return { weightKg: Math.max(stepKg, Math.floor((from * 0.9) / stepKg + 1e-6) * stepKg), reps: p.hi, kind: 'less-weight' }
}

interface AdviceInput {
  last?: Done
  before?: Done
  /** Vorgabe des vorigen Satzes, fehlt = dieselbe */
  beforePlan?: SetPlan
  startKg: number
  stepKg: number
  bodyKg?: number
  /** Du hast dich entschieden, leichter neu aufzubauen */
  ease?: boolean
}
function advise(p: SetPlan, x: AdviceInput): SetAdvice {
  const { last, before, startKg, stepKg, bodyKg = 0 } = x
  if (p.kind === 'time') return { weightKg: 0, reps: Math.max(p.hi, last?.reps ?? 0), kind: last ? 'hold' : 'start' }
  if (p.kind === 'free') {
    const reps = last ? last.reps + 1 : before?.reps ?? 10
    return { weightKg: last?.weightKg ?? before?.weightKg ?? startKg, reps, kind: last ? 'more-reps' : 'start' }
  }
  const lo = p.kind === 'max' ? Math.min(p.hi, 8) : p.lo
  if (last) {
    // Ganz anderer Bereich als letztes Mal (anderer Plan): Gewicht umrechnen
    if (p.kind !== 'max' && stepKg > 0 && last.weightKg > 0 && (last.reps < p.lo - 3 || last.reps > p.hi + 3)) {
      return { weightKg: weightFor(last, p.hi, stepKg, bodyKg), reps: p.lo, kind: 'hold' }
    }
    if (last.reps >= p.hi) return stepKg > 0 ? { weightKg: last.weightKg + stepKg, reps: lo, kind: 'more-weight' } : { weightKg: last.weightKg, reps: p.hi, kind: 'hold' }
    if (p.kind !== 'max' && last.reps < p.lo - 1 && last.weightKg > 0) return { weightKg: Math.max(0, last.weightKg - stepKg), reps: p.lo, kind: 'less-weight' }
    return { weightKg: last.weightKg, reps: Math.max(p.kind === 'max' ? 1 : p.lo, last.reps + 1), kind: 'more-reps' }
  }
  if (before) {
    if (p.kind === 'max' || before.weightKg <= 0 || stepKg <= 0) return { weightKg: before.weightKg, reps: Math.min(p.hi, Math.max(1, before.reps)), kind: 'start' }
    // Höchstens drei Schritte mehr auf einmal, damit der erste Tag nicht zu schwer wird
    const kg = Math.min(before.weightKg + 3 * stepKg, weightFor(before, p.hi, stepKg, bodyKg))
    return { weightKg: before.reps < p.lo ? Math.max(0, Math.min(kg, before.weightKg)) : Math.max(before.weightKg, kg), reps: p.lo, kind: 'start' }
  }
  return { weightKg: startKg, reps: p.kind === 'max' ? Math.min(p.hi, 6) : p.lo, kind: 'start' }
}

/** Kurz wie im Plan: „10–12“, „max. 12“, „10 je Seite“, „30 s“, „frei“ */
export function planText(p: SetPlan): string {
  if (p.kind === 'free') return 'frei'
  const range = p.lo === p.hi || p.kind === 'max' ? String(p.hi) : `${p.lo}–${p.hi}`
  return p.kind === 'max' ? `max. ${range}` : p.kind === 'side' ? `${range} je Seite` : p.kind === 'time' ? `${range} s` : range
}

/** Alle Sätze einer Übung in einer Zeile: „4 Sätze, 6–12 Wdh.“ */
export function setsText(sets: readonly SetPlan[]): string {
  const { kind } = sets[0]
  const lo = Math.min(...sets.map((x) => x.lo)), hi = Math.max(...sets.map((x) => x.hi))
  const range = lo === hi ? String(hi) : `${lo}–${hi}`
  return `${sets.length} ${sets.length === 1 ? 'Satz' : 'Sätze'}, ${
    kind === 'free' ? 'so viele du sauber schaffst' : kind === 'max' ? `bis zu ${hi} Wdh.` : kind === 'time' ? `${range} Sekunden halten` : `${range} Wdh.${kind === 'side' ? ' je Seite' : ''}`}`
}

/** Vorgabe für Satz `k`. Ohne Programm ergibt sie sich aus Übungsart und Trainingsziel. */
export function planFor(w: Pick<WorkoutRecord, 'plan'>, e: Exercise, k: number, s: Pick<Settings, 'goal' | 'restSeconds'>): SetPlan {
  // Nach dem Tauschen kann die Vorgabe nicht passen: Sekunden für eine Übung mit Wiederholungen oder umgekehrt
  const list = w.plan?.[e.id]?.filter((p) => p.kind === 'free' || (p.kind === 'time') === !!e.timed)
  if (list?.length) return list[Math.min(k, list.length - 1)]
  const type = e.type === 'run' ? 'core' : e.type
  if (e.timed) return { lo: 30, hi: 30, rest: s.restSeconds[type], kind: 'time' }
  const [lo, hi] = REP_RANGES[s.goal][type]
  return { lo, hi, rest: s.restSeconds[type] }
}
