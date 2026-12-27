import { QUEST_ADAPTIVE, QUEST_START, SEASON } from '../config/balance'
import { SEASONS, SEASON_PATH, type SeasonDef, type SeasonQuestType } from '../config/seasons'
import type { Focus } from '../db/types'
import { weekStart } from '../lib/date'
import type { WorkoutFact } from './facts'
import { loadKg, monthStartDay, type Quest, type QuestUnit } from './quests'

const LENGTH = SEASON.weeks * 7
const ROMAN = ['', '', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X']

export interface SeasonInfo {
  /** Laufende Nummer ab 0 */
  index: number
  def: SeasonDef
  /** Name mit Runde, z. B. "Frostschmiede II" */
  name: string
  start: number
  /** Letzter Tag */
  end: number
  daysLeft: number
  /** Laufende Woche ab 1 */
  week: number
}

export function seasonByIndex(index: number, anchorDay: number, today: number): SeasonInfo {
  const def = SEASONS[index % SEASONS.length]
  const round = Math.floor(index / SEASONS.length) + 1
  const start = weekStart(anchorDay) + index * LENGTH
  return {
    index, def, start,
    name: def.name + (ROMAN[round] ?? ` ${round}`),
    end: start + LENGTH - 1,
    daysLeft: start + LENGTH - 1 - today,
    week: Math.min(SEASON.weeks, Math.max(1, Math.floor((today - start) / 7) + 1)),
  }
}

/** Saison an diesem Tag. Deine erste Saison beginnt in der Woche, in der du die App eingerichtet hast. */
export const seasonAt = (anchorDay: number, today: number): SeasonInfo =>
  seasonByIndex(Math.max(0, Math.floor((today - weekStart(anchorDay)) / LENGTH)), anchorDay, today)

export interface SeasonContext {
  anchorDay: number
  today: number
  daysPerWeek: number
  focus: Focus
  workouts: readonly WorkoutFact[]
  /** Tage, an denen eine Tages-Quest geschafft wurde */
  dailyQuestDays: readonly number[]
  /** IDs schon verbuchter Saison-Quests (bleiben erledigt, auch wenn sich Ziele ändern) */
  loggedQuests: ReadonlySet<string>
}

export interface SeasonState {
  info: SeasonInfo
  quests: Quest[]
  points: number
  goal: number
  /** Erreichte Stufe 0 bis SEASON.stages */
  stage: number
  hpPercent: number
  defeated: boolean
}

/** Ersetzt Quest-Arten, die nicht zum Trainingsfokus passen, ohne Dopplungen. */
export function questTypes(def: SeasonDef, focus: Focus): SeasonQuestType[] {
  const unfit: SeasonQuestType[] = focus === 'run' ? ['volume', 'variety'] : focus === 'gym' ? ['km'] : []
  const spare: SeasonQuestType[] =
    focus === 'run' ? ['km', 'fullWeeks', 'daily', 'mobility', 'records'] : ['volume', 'variety', 'daily', 'fullWeeks', 'mobility']
  const out: SeasonQuestType[] = def.quests.filter((q) => !unfit.includes(q))
  for (const q of spare) if (out.length < 3 && !out.includes(q)) out.push(q)
  return out
}

/** Übliche Last pro Einheit: 4 Wochen vor der Saison, sonst die ersten 4 Einheiten der Saison, sonst Startwert. */
function usualLoad(ctx: SeasonContext, start: number): number {
  const counted = ctx.workouts.filter((w) => w.counted)
  const before = counted.filter((w) => w.day < start && w.day >= start - QUEST_ADAPTIVE.lookbackDays)
  const first = counted.filter((w) => w.day >= start).slice(0, QUEST_ADAPTIVE.minWorkouts)
  const base = before.length >= QUEST_ADAPTIVE.minWorkouts ? before : first.length >= QUEST_ADAPTIVE.minWorkouts ? first : null
  return base ? base.reduce((a, w) => a + loadKg(w), 0) / base.length : QUEST_START.dailyVolumeKg
}

const inSeason = (day: number, i: SeasonInfo) => day >= i.start && day <= i.end

/** Planerfüllung je Saisonwoche, höchstens 1. Extra-Training bringt nichts. */
function weekShares(ctx: SeasonContext, info: SeasonInfo): number[] {
  const weeks = Array.from({ length: SEASON.weeks }, () => 0)
  for (const w of ctx.workouts) {
    if (w.counted && inSeason(w.day, info)) weeks[Math.floor((w.day - info.start) / 7)] += w.share
  }
  return weeks.map((x) => Math.min(1, x))
}

/**
 * Extra-Tage: Ein gezähltes Workout, vor dem die Planwoche schon voll war.
 * Pro Kalendermonat gibt nur der erste Extra-Tag Punkte, damit Mehrtraining nie ein Dauerziel wird.
 */
export function extraDayCount(workouts: readonly WorkoutFact[], info: SeasonInfo): number {
  const months = new Set<number>()
  const used = new Map<number, number>()
  for (const w of [...workouts].filter((x) => x.counted && inSeason(x.day, info)).sort((a, b) => a.day - b.day || a.id - b.id)) {
    const ws = weekStart(w.day)
    const before = used.get(ws) ?? 0
    used.set(ws, before + w.share)
    if (before >= 0.99) months.add(monthStartDay(w.day))
  }
  return months.size
}

function seasonQuest(type: SeasonQuestType, ctx: SeasonContext, info: SeasonInfo, shares: number[]): Quest {
  const mine = ctx.workouts.filter((w) => inSeason(w.day, info))
  const d = ctx.daysPerWeek
  const planned = d * SEASON.weeks
  const sum = (f: (w: WorkoutFact) => number) => mine.reduce((a, w) => a + f(w), 0)
  const make = (title: string, unit: QuestUnit, target: number, progress: number) => ({ title, unit, target, progress })
  const q = {
    volume: () => {
      const t = usualLoad(ctx, info.start) * planned * SEASON.questShare
      return make('Bewege {target}', 'volume', Math.max(1000, Math.round(t / 1000) * 1000), sum(loadKg))
    },
    km: () => {
      const runs = ctx.focus === 'run' ? planned : SEASON.weeks
      return make('Laufe {target}', 'km', Math.round(runs * QUEST_START.dailyRunKm * SEASON.questShare), sum((w) => w.km))
    },
    records: () => make('Stelle {target} Rekorde auf', 'count', Math.max(2, Math.round(Math.min(4, d) * 1.25)), sum((w) => w.records.length)),
    mobility: () => make('Mach {target} Mobility-Sätze', 'count', Math.round(planned * 0.5), sum((w) => w.mobilitySets)),
    variety: () => make('Trainiere {target} verschiedene Übungen', 'count', Math.min(12, 4 + 2 * d), new Set(mine.flatMap((w) => w.exerciseIds)).size),
    // 0,99 statt 1 wegen Rundung (3 * 1/3)
    fullWeeks: () => make('Schaffe {target} volle Planwochen', 'count', SEASON.fullWeeks, shares.filter((x) => x > 0.99).length),
    daily: () => make('Schaffe {target} Tages-Quests', 'count', Math.round(planned * 0.5), ctx.dailyQuestDays.filter((x) => inSeason(x, info)).length),
  }[type]()
  const id = `season:${info.index}:${type}`
  return { id, kind: 'season', ...q, reward: 0, done: ctx.loggedQuests.has(id) || q.progress >= q.target }
}

export function seasonState(ctx: SeasonContext): SeasonState {
  const info = seasonAt(ctx.anchorDay, ctx.today)
  const shares = weekShares(ctx, info)
  const quests = questTypes(info.def, ctx.focus).map((t) => seasonQuest(t, ctx, info, shares))
  // Verbuchte Quests zählen weiter, auch wenn ein Fokuswechsel andere Quests anzeigt.
  const doneIds = new Set(quests.filter((q) => q.done).map((q) => q.id))
  for (const id of ctx.loggedQuests) if (id.startsWith(`season:${info.index}:`)) doneIds.add(id)
  const goal = SEASON.stages * SEASON.pointsPerStage
  const points = Math.round(shares.reduce((a, b) => a + b, 0) * SEASON.pointsPerWeek) + Math.min(3, doneIds.size) * SEASON.questPoints
    + extraDayCount(ctx.workouts, info) * SEASON.extraDayPoints
  return {
    info, quests, points, goal,
    stage: Math.min(SEASON.stages, Math.floor(points / SEASON.pointsPerStage)),
    hpPercent: bossHp(points, goal),
    defeated: points >= goal,
  }
}

/** Leben des Bosses in Prozent bei diesem Punktestand */
export const bossHp = (points: number, goal: number) => Math.max(0, Math.ceil((1 - points / goal) * 100))

/**
 * Punkte, die der Boss auf diesem Gerät schon als Treffer gezeigt hat (`stored` = "Saison:Punkte").
 * Neue Saison oder noch nie gesehen: 0. Nach einem Zurücksetzen gilt der kleinere aktuelle Stand.
 */
export function seenPoints(stored: string | null, index: number, points: number): number {
  const [i, p] = (stored ?? '').split(':').map(Number)
  return stored && i === index && Number.isFinite(p) ? Math.min(p, points) : 0
}

export const badgeId = (index: number) => `badge:${index}`

/** Stück für eine Stufe. 'drop' = Überraschung. */
export function stageItem(info: SeasonInfo, stage: number): string | null {
  const step = SEASON_PATH.find((p) => p.stage === stage)
  if (!step) return null
  if (step.reward === 'drop') return 'drop'
  if (step.reward === 'badge') return badgeId(info.index)
  return `${step.reward}:${info.def.id}`
}
