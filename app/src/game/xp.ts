import { BASE_DAYS_PER_WEEK, CARDIO, COMEBACK, LIMITS, STREAK, XP } from '../config/balance'
import type { SetRecord } from '../db/types'
import { cardioCredit, isEndurance } from './strength'

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
const BASELINE_MS = 28 * 86400000

/**
 * Faire XP für jeden Rhythmus: Eine Planwoche ist immer gleich viel wert, egal ob
 * sie aus 2 oder 6 Einheiten besteht. Jedes Workout verbraucht 1/Trainingstage
 * dieses Wochenbudgets. Was darüber hinausgeht, zählt nur anteilig. Dadurch bringt
 * weder Übertraining noch das Umstellen der Trainingstage einen Vorteil.
 */
export function sessionBudget(daysPerWeek: number, usedShare: number): { share: number; factor: number } {
  const share = 1 / clamp(daysPerWeek, 1, 7)
  const full = clamp(1 - usedShare, 0, share)
  const eff = full + (share - full) * LIMITS.overLimitFactor
  return { share, factor: eff * BASE_DAYS_PER_WEEK }
}

export const streakMultiplier = (streakDays: number) =>
  1 + Math.min(STREAK.maxBonus, Math.floor(streakDays / 7) * STREAK.bonusPerWeek)

/** Wiederkehrer-Bonus für die ersten Workouts nach einer langen Pause. `past` = frühere Trainingstage, aufsteigend. */
export function isComeback(past: readonly number[], today: number, daysPerWeek: number): boolean {
  const list = [...past.filter((d) => d < today), today]
  const gap = Math.max(COMEBACK.minGapDays, Math.ceil(14 / clamp(daysPerWeek, 1, 7)) + 3)
  for (let k = 0; k < COMEBACK.workouts; k++) {
    const i = list.length - 1 - k
    if (i >= 1 && list[i] - list[i - 1] >= gap) return true
  }
  return false
}

type Effort = Pick<SetRecord, 'warmup' | 'weightKg' | 'reps' | 'distanceKm' | 'durationSec'>

/** Leistung eines Satzes: Volumen (bei Körpergewichtsübungen inkl. Körperanteil) oder Distanz. */
const effort = (s: Effort, bodyKg: number) => (s.distanceKm ? s.distanceKm : s.durationSec ? s.durationSec / 60 : (s.weightKg + bodyKg || 1) * s.reps)

/** Sätze, die so viele Cardio-Minuten eines Workouts zusammen wert sind: ohne Obergrenze, aber immer flacher */
const cardioSets = (min: number) =>
  XP.runSetEquivalent * Math.min(1, min / XP.runFullMinutes) +
  Math.max(0, cardioCredit(min) - XP.runFullMinutes) * CARDIO.xpSetsPerMinute

const minutesOf = (s: Effort) => (!s.warmup && isEndurance(s) ? (s.durationSec ?? 0) / 60 : 0)

/** Wie viele "normale Sätze" ein Eintrag wert ist. `before` = Cardio-Minuten, die in diesem Workout schon zählen. */
export function setEquivalents(s: Effort, before = 0): number {
  if (s.warmup) return 0
  if (isEndurance(s)) return cardioSets(before + minutesOf(s)) - cardioSets(before)
  return 1
}

export interface SetXpInput {
  set: Effort & Pick<SetRecord, 'workoutId' | 'loggedAt'>
  bodyKg: number
  /** Alle früheren Sätze derselben Übung */
  history: readonly SetRecord[]
  /** Bereits in diesem Workout geloggte Einträge (alle Übungen) */
  workoutSets: readonly SetRecord[]
  /** Faktoren des Workouts, beim Start festgelegt */
  factor: number
  streakMult: number
  comebackMult: number
  prestigeMult?: number
  hasPr: boolean
  exerciseId: string
}

export interface SetXp {
  set: number
  pr: number
  streak: number
  comeback: number
  prestigeBonus: number
  total: number
}

/** Teilt einen Grundbetrag in Basis, Streak-, Comeback- und Prestige-Bonus auf (alles ganze Zahlen). */
export function withBonuses(base: number, streakMult: number, comebackMult: number, prestigeMult = 1) {
  return {
    streak: Math.round(base * (streakMult - 1)), comeback: Math.round(base * (comebackMult - 1)),
    prestigeBonus: Math.round(base * (prestigeMult - 1)),
  }
}

export function computeSetXp(i: SetXpInput): SetXp {
  if (i.set.warmup) return { set: 0, pr: 0, streak: 0, comeback: 0, prestigeBonus: 0, total: 0 }

  const recent = i.history.filter(
    (x) => !x.warmup && x.workoutId !== i.set.workoutId && x.loggedAt > i.set.loggedAt - BASELINE_MS,
  )
  const avg = recent.reduce((a, x) => a + effort(x, i.bodyKg), 0) / (recent.length || 1)
  const ratio = recent.length ? clamp(effort(i.set, i.bodyKg) / avg, XP.minVolumeRatio, XP.maxVolumeRatio) : 1

  const before = i.workoutSets.reduce((a, x) => a + minutesOf(x), 0)
  const eq = setEquivalents(i.set, before)
  const used = cardioSets(before) + i.workoutSets.reduce((a, x) => a + (isEndurance(x) ? 0 : setEquivalents(x)), 0)
  const full = clamp(LIMITS.fullXpSetsPerWorkout - used, 0, eq)
  const counted = full + (eq - full) * LIMITS.overLimitFactor

  const set = Math.max(1, Math.round(XP.perSet * counted * ratio * i.factor))

  const prSets = i.workoutSets.filter((x) => x.prs?.length)
  const prAllowed =
    i.hasPr &&
    !prSets.some((x) => x.exerciseId === i.exerciseId) &&
    new Set(prSets.map((x) => x.exerciseId)).size < XP.maxPrPerWorkout
  const pr = prAllowed ? Math.round(XP.personalRecord * i.factor) : 0

  const { streak, comeback, prestigeBonus } = withBonuses(set + pr, i.streakMult, i.comebackMult, i.prestigeMult)
  return { set, pr, streak, comeback, prestigeBonus, total: set + pr + streak + comeback + prestigeBonus }
}

/** Zählt das Workout als echtes Training (Streak, Abschluss-XP)? */
export function workoutCounts(sets: readonly Effort[]): boolean {
  const lifting = sets.filter((s) => !s.warmup && !isEndurance(s)).length
  const runMin = sets.reduce((a, s) => a + (isEndurance(s) ? (s.durationSec ?? 0) / 60 : 0), 0)
  return lifting >= LIMITS.minSetsForWorkout || runMin >= LIMITS.minRunMinutesForWorkout
}
