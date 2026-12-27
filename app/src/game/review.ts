import { TREASURE_BY_ID, TREASURE_RARITY } from '../config/mine'
import type { HaulRecord, PlanEntry, QuestLogEntry, TreasureRecord, XpEntry } from '../db/types'
import { dateOfDay, dayNumber, weekStart, weekdayOf } from '../lib/date'
import type { WorkoutFact } from './facts'
import { daysInMonth, monthStartDay } from './quests'
import { planOn } from './streak'

export type PeriodKind = 'week' | 'month' | 'year'

export interface Period {
  kind: PeriodKind
  start: number
  /** Erster Tag danach */
  end: number
}

const yearStart = (day: number) => dayNumber(new Date(dateOfDay(day).getFullYear(), 0, 1, 12))

/** Zeitraum, in dem dieser Tag liegt. */
export function periodOf(kind: PeriodKind, day: number): Period {
  if (kind === 'week') return { kind, start: weekStart(day), end: weekStart(day) + 7 }
  if (kind === 'month') return { kind, start: monthStartDay(day), end: monthStartDay(day) + daysInMonth(day) }
  return { kind, start: yearStart(day), end: dayNumber(new Date(dateOfDay(day).getFullYear() + 1, 0, 1, 12)) }
}

export const previousPeriod = (p: Period): Period => periodOf(p.kind, p.start - 1)

export interface ReviewData {
  workouts: readonly WorkoutFact[]
  xpLog: readonly Pick<XpEntry, 'at' | 'amount' | 'source'>[]
  quests: readonly Pick<QuestLogEntry, 'completedAt' | 'kind'>[]
  achievementTimes: readonly number[]
  plan: readonly PlanEntry[]
  today: number
}

export interface PeriodTotals {
  workouts: number
  minutes: number
  volumeKg: number
  km: number
  sets: number
  records: number
  xp: number
}

export interface Review extends PeriodTotals {
  period: Period
  planned: number
  /** Übungen mit neuem Rekord, häufigste zuerst */
  recordExercises: string[]
  topExercise: { id: string; sets: number } | null
  /** Beliebtester Wochentag (Montag = 0) */
  topWeekday: number | null
  biggest: { session: string; volumeKg: number; km: number; day: number } | null
  quests: number
  bosses: number
  badges: number
  previous: PeriodTotals
}

const inside = (day: number, p: Period) => day >= p.start && day < p.end

function totals(d: ReviewData, p: Period): PeriodTotals {
  const w = d.workouts.filter((x) => x.counted && inside(x.day, p))
  const sum = (f: (x: WorkoutFact) => number) => w.reduce((a, x) => a + f(x), 0)
  return {
    workouts: w.length,
    minutes: Math.round(sum((x) => x.minutes)),
    volumeKg: sum((x) => x.volumeKg),
    km: sum((x) => x.km),
    sets: sum((x) => x.sets),
    records: sum((x) => x.records.length),
    // Der Prestige-Neustart ist keine Trainingsleistung
    xp: d.xpLog.filter((e) => e.source !== 'prestige' && inside(dayNumber(e.at), p)).reduce((a, e) => a + e.amount, 0),
  }
}

/** Schlüssel mit dem höchsten Wert zuerst. */
const ranked = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])

export function buildReview(d: ReviewData, period: Period): Review {
  const w = d.workouts.filter((x) => x.counted && inside(x.day, period))
  const bySets = new Map<string, number>()
  const byRecord = new Map<string, number>()
  const byDay = new Map<string, number>()
  for (const x of w) {
    for (const [id, n] of Object.entries(x.setsByExercise)) bySets.set(id, (bySets.get(id) ?? 0) + n)
    for (const id of x.records) byRecord.set(id, (byRecord.get(id) ?? 0) + 1)
    const wd = String(weekdayOf(x.day))
    byDay.set(wd, (byDay.get(wd) ?? 0) + 1)
  }
  let planned = 0
  const firstDay = d.plan[0]?.day ?? period.start
  for (let day = Math.max(period.start, firstDay); day < period.end && day <= d.today; day++) {
    if (planOn(d.plan, day).includes(weekdayOf(day))) planned++
  }
  const big = [...w].sort((a, b) => b.volumeKg - a.volumeKg || b.km - a.km)[0]
  const quests = d.quests.filter((q) => inside(dayNumber(q.completedAt), period))
  const top = ranked(bySets)[0]
  const topDay = ranked(byDay)[0]
  return {
    period,
    ...totals(d, period),
    planned,
    recordExercises: ranked(byRecord).map(([id]) => id),
    topExercise: top ? { id: top[0], sets: top[1] } : null,
    // Erst ab mehreren Einheiten aussagekräftig
    topWeekday: topDay && topDay[1] >= 2 ? Number(topDay[0]) : null,
    biggest: big ? { session: big.session, volumeKg: big.volumeKg, km: big.km, day: big.day } : null,
    quests: quests.filter((q) => q.kind !== 'boss').length,
    bosses: quests.filter((q) => q.kind === 'boss').length,
    badges: d.achievementTimes.filter((t) => inside(dayNumber(t), period)).length,
    previous: totals(d, previousPeriod(period)),
  }
}

/** Zeiträume mit mindestens einem gezählten Workout, neueste zuerst. */
export function periodsWithTraining(kind: PeriodKind, workouts: readonly WorkoutFact[]): Period[] {
  const starts = new Map<number, Period>()
  for (const w of workouts) {
    if (!w.counted) continue
    const p = periodOf(kind, w.day)
    starts.set(p.start, p)
  }
  return [...starts.values()].sort((a, b) => b.start - a.start)
}

const THINGS = [
  { kg: 140000, one: 'ein Blauwal', many: 'Blauwale' },
  { kg: 5000, one: 'ein Elefant', many: 'Elefanten' },
  { kg: 1300, one: 'ein Kleinwagen', many: 'Kleinwagen' },
  { kg: 250, one: 'ein Klavier', many: 'Klaviere' },
]

/** Anschaulicher Vergleich, z. B. "etwa so viel wie 4 Elefanten". */
export function weightComparison(kg: number): string | null {
  const t = THINGS.find((x) => kg >= x.kg * 0.95)
  if (!t) return null
  const n = Math.round(kg / t.kg)
  return `etwa so viel wie ${n <= 1 ? t.one : `${n} ${t.many}`}`
}

export interface PeriodFinds {
  /** Seltenster Schatz im Zeitraum (ID), bei Gleichstand der wertvollste */
  best: string | null
  treasures: number
  /** Workouts, in denen ein Riesenblock zerbrochen ist */
  blocks: number
  /** Erlös aus dem Erz dieser Workouts, soweit verkauft */
  sold: number
}

export function periodFinds(
  treasures: readonly Pick<TreasureRecord, 'item' | 'foundAt' | 'value'>[],
  hauls: readonly Pick<HaulRecord, 'at' | 'block' | 'soldFor'>[],
  period: Period,
): PeriodFinds {
  const order = Object.keys(TREASURE_RARITY)
  const rank = (item: string) => order.indexOf(TREASURE_BY_ID[item]?.rarity ?? '')
  const found = treasures.filter((t) => TREASURE_BY_ID[t.item] && inside(dayNumber(t.foundAt), period))
  const mined = hauls.filter((h) => inside(dayNumber(h.at), period))
  const best = [...found].sort((a, b) => rank(b.item) - rank(a.item) || b.value - a.value)[0]
  return {
    best: best?.item ?? null,
    treasures: found.length,
    blocks: mined.filter((h) => h.block).length,
    sold: mined.reduce((a, h) => a + (h.soldFor ?? 0), 0),
  }
}
