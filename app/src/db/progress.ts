import { COMEBACK, MAX_LEVEL, XP, prestigeMultiplier } from '../config/balance'
import { getExercise } from '../config/exercises'
import { newlyUnlocked } from '../game/achievements'
import { levelFromXp, totalXpForLevel } from '../game/level'
import { mineFactor } from '../game/mine'
import { detectPRs, type PersonalRecord } from '../game/pr'
import { completedQuests, type Quest } from '../game/quests'
import { planOn } from '../game/streak'
import { computeSetXp, isComeback, sessionBudget, streakMultiplier, withBonuses, workoutCounts, type SetXp } from '../game/xp'
import { dayNumber, weekStart } from '../lib/date'
import type { AppDB } from './db'
import { loadMetrics, loadStreak, questContext } from './history'
import { settleCollectibles } from './seasons'
import { dropHaul } from './mine'
import { DEFAULT_SETTINGS } from './settings-defaults'
import type { SetRecord, WorkoutRecord, XpEntry, XpSource } from './types'

/** Verbucht XP im Protokoll und im Profil. Nur innerhalb einer Transaktion aufrufen. */
async function credit(db: AppDB, base: Omit<XpEntry, 'id' | 'amount' | 'source'>, parts: Partial<Record<XpSource, number>>) {
  let sum = 0
  for (const [source, amount] of Object.entries(parts) as [XpSource, number][]) {
    if (!amount) continue
    await db.xpLog.add({ ...base, source, amount })
    sum += amount
  }
  const p = await db.profile.get('main')
  const before = p?.xp ?? 0
  if (sum) await db.profile.update('main', { xp: before + sum })
  return { xpBefore: before, xpAfter: before + sum }
}

async function revoke(db: AppDB, entries: XpEntry[]) {
  const sum = entries.reduce((a, e) => a + e.amount, 0)
  await db.xpLog.bulkDelete(entries.map((e) => e.id!))
  const p = await db.profile.get('main')
  if (p) await db.profile.update('main', { xp: Math.max(0, p.xp - sum) })
}

/** Legt fest, wie viel dieses Workout wert ist (Wochenplan, Streak, Comeback). */
async function workoutFactors(db: AppDB, startedAt: number) {
  const today = dayNumber(startedAt)
  const plan = await db.planHistory.orderBy('day').toArray()
  const days = planOn(plan, today).length || DEFAULT_SETTINGS.trainingDays.length
  const past = (await db.workouts.where('startedAt').below(startedAt).sortBy('startedAt')).filter((w) => w.counted)
  const pastDays = past.map((w) => dayNumber(w.startedAt))
  const monday = weekStart(today)
  const used = past.filter((_, i) => pastDays[i] >= monday).reduce((a, w) => a + (w.share ?? 0), 0)
  const { share, factor } = sessionBudget(days, used)
  return {
    share,
    xpFactor: factor,
    streakMult: streakMultiplier((await loadStreak(db, pastDays, today)).days),
    comebackMult: isComeback(pastDays, today, days) ? COMEBACK.xpMultiplier : 1,
    prestigeMult: prestigeMultiplier((await db.profile.get('main'))?.prestige ?? 0),
  }
}

/** Wäre ein Workout jetzt Mehrtraining über den Wochenplan hinaus? Dann bringt es kein Erz. */
export const isExtraWorkout = async (db: AppDB, at = Date.now()) => mineFactor(await workoutFactors(db, at)) === 0

export async function createWorkout(db: AppDB, session: string, exerciseIds: string[], startedAt = Date.now(), setGoals?: Record<string, number>, cardioMin?: Record<string, number>): Promise<number> {
  return db.transaction('rw', db.workouts, db.planHistory, db.profile, db.unlocks, async () =>
    db.workouts.add({ startedAt, session, exerciseIds, ...(setGoals ? { setGoals } : {}), ...(cardioMin ? { cardioMin } : {}), ...(await workoutFactors(db, startedAt)) }),
  )
}

export interface SetResult {
  setId: number
  loggedAt: number
  xp: SetXp
  prs: PersonalRecord[]
  /** Erster Rekord dieser Übung im Workout: große Feier */
  bigMoment: boolean
  xpBefore: number
  xpAfter: number
}

/** Rein rechnerisch: XP und Rekorde eines Satzes. Auch für die Vorschau auf dem Button. */
export function evaluateSet(w: WorkoutRecord, set: SetRecord, history: SetRecord[], workoutSets: SetRecord[]) {
  const { bodyKg } = getExercise(set.exerciseId)
  const prs = detectPRs(history, set, !bodyKg)
  const xp = computeSetXp({
    set,
    exerciseId: set.exerciseId,
    bodyKg: bodyKg ?? 0,
    history,
    workoutSets,
    factor: w.xpFactor ?? 1,
    streakMult: w.streakMult ?? 1,
    comebackMult: w.comebackMult ?? 1,
    prestigeMult: w.prestigeMult ?? 1,
    hasPr: prs.length > 0,
  })
  return { prs, xp }
}

async function awardSet(db: AppDB, w: WorkoutRecord, set: SetRecord): Promise<SetResult> {
  const isEarlier = (x: SetRecord) => x.id !== set.id && x.loggedAt <= set.loggedAt
  const history = (await db.sets.where('exerciseId').equals(set.exerciseId).toArray()).filter(isEarlier)
  const workoutSets = (await db.sets.where('workoutId').equals(w.id!).toArray()).filter(isEarlier)
  const { prs, xp } = evaluateSet(w, set, history, workoutSets)
  const bigMoment = prs.length > 0 && !workoutSets.some((x) => x.exerciseId === set.exerciseId && x.prs?.length)
  if (prs.length) await db.sets.update(set.id!, { prs: prs.map((p) => p.type) })
  const totals = await credit(
    db,
    { at: set.loggedAt, workoutId: w.id, setId: set.id },
    { set: xp.set, pr: xp.pr, streak: xp.streak, comeback: xp.comeback, prestigeBonus: xp.prestigeBonus },
  )
  return { setId: set.id!, loggedAt: set.loggedAt, xp, prs, bigMoment, ...totals }
}

export async function addSet(db: AppDB, input: Omit<SetRecord, 'id' | 'loggedAt' | 'prs'>, at = Date.now()): Promise<SetResult> {
  return db.transaction('rw', db.workouts, db.sets, db.xpLog, db.profile, async () => {
    const w = await db.workouts.get(input.workoutId)
    if (!w || w.endedAt != null) throw new Error('Workout läuft nicht mehr.')
    const row: SetRecord = { ...input, loggedAt: at }
    const id = await db.sets.add({ ...row })
    return awardSet(db, w, { ...row, id })
  })
}

/** Löscht einen Satz und nimmt genau die dafür vergebenen XP zurück. */
export async function removeSet(db: AppDB, id: number): Promise<void> {
  await db.transaction('rw', db.sets, db.xpLog, db.profile, async () => {
    await revoke(db, await db.xpLog.where('setId').equals(id).toArray())
    await db.sets.delete(id)
  })
}

export async function removeWorkout(db: AppDB, id: number): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await revoke(db, await db.xpLog.where('workoutId').equals(id).toArray())
    await db.questLog.where('workoutId').equals(id).delete()
    await db.achievements.where('workoutId').equals(id).delete()
    await db.unlocks.where('workoutId').equals(id).delete()
    // Schon gedrehte Drehs und ihre Gewinne bleiben, offene verfallen mit dem Workout
    await db.spins.where('workoutId').equals(id).filter((s) => s.spunAt == null).delete()
    await db.chests.where('workoutId').equals(id).filter((c) => c.openedAt == null).delete()
    await dropHaul(db, id)
    await db.sets.where('workoutId').equals(id).delete()
    await db.workouts.delete(id)
  })
}

const FORGOTTEN_MS = 2 * 3600000

export interface CompletionResult {
  xpBefore: number
  xpAfter: number
  quests: Quest[]
  achievements: string[]
}

/** Verbucht fällige Quests (einmal pro Zeitraum) und schaltet erreichte Abzeichen frei. */
async function settle(db: AppDB, w: WorkoutRecord, at: number) {
  const ctx = await questContext(db, dayNumber(w.startedAt))
  const known = new Set((await db.questLog.toArray()).map((q) => q.id))
  const quests: Quest[] = []
  let xpBefore: number | null = null
  let xpAfter = 0
  for (const q of completedQuests(ctx).filter((x) => !known.has(x.id))) {
    await db.questLog.add({
      id: q.id, kind: q.kind, title: q.title, unit: q.unit, target: q.target, completedAt: at, xp: q.reward, workoutId: w.id,
    })
    const r = await credit(db, { at, workoutId: w.id }, { quest: q.reward })
    xpBefore ??= r.xpBefore
    xpAfter = r.xpAfter
    quests.push(q)
  }
  return { quests, xpBefore, xpAfter }
}

export async function unlockAchievements(db: AppDB, at: number, workoutId?: number): Promise<string[]> {
  const have = new Set((await db.achievements.toArray()).map((a) => a.id))
  const fresh = newlyUnlocked(await loadMetrics(db), have)
  for (const d of fresh) await db.achievements.add({ id: d.id, unlockedAt: at, workoutId })
  return fresh.map((d) => d.id)
}

async function complete(
  db: AppDB, w: WorkoutRecord, endedAt: number, withQuests: boolean, rnd: () => number = Math.random,
): Promise<CompletionResult> {
  const sets = await db.sets.where('workoutId').equals(w.id!).toArray()
  const counted = workoutCounts(sets)
  // Vergessen zu beenden? Dann zählt der letzte Satz als Ende.
  const last = sets.reduce((a, s) => Math.max(a, s.loggedAt), w.startedAt)
  const end = endedAt - last > FORGOTTEN_MS ? last : endedAt
  await db.workouts.update(w.id!, { endedAt: end, counted })
  const base = counted ? Math.round(XP.workoutComplete * (w.xpFactor ?? 1)) : 0
  const main = await credit(db, { at: end, workoutId: w.id }, { workout: base, ...withBonuses(base, w.streakMult ?? 1, w.comebackMult ?? 1, w.prestigeMult ?? 1) })
  if (!withQuests || !counted) return { ...main, quests: [], achievements: [] }
  const q = await settle(db, w, end)
  await settleCollectibles(db, { ...w, endedAt: end, counted }, end, rnd)
  const achievements = await unlockAchievements(db, end, w.id)
  return { xpBefore: main.xpBefore, xpAfter: q.quests.length ? q.xpAfter : main.xpAfter, quests: q.quests, achievements }
}

/** `rnd` ist nur für Tests austauschbar (Überraschungs-Funde). */
export async function completeWorkout(db: AppDB, id: number, at = Date.now(), rnd: () => number = Math.random) {
  return db.transaction('rw', db.tables, async () => {
    const w = await db.workouts.get(id)
    if (!w || w.endedAt != null) return null
    return complete(db, w, at, true, rnd)
  })
}

/**
 * Prestige: Level und XP beginnen neu, der Überschuss über Level 100 bleibt erhalten.
 * Workouts, Rekorde, Stats, Streak, Abzeichen und alle Belohnungen bleiben unangetastet.
 */
export async function startPrestige(db: AppDB, at = Date.now()): Promise<boolean> {
  return db.transaction('rw', db.tables, async () => {
    const p = await db.profile.get('main')
    if (!p || !levelFromXp(p.xp).isMax) return false
    await credit(db, { at }, { prestige: -totalXpForLevel(MAX_LEVEL) })
    await db.profile.update('main', { prestige: (p.prestige ?? 0) + 1 })
    await unlockAchievements(db, at)
    return true
  })
}

/** Startdatensatz für den Planverlauf, falls er fehlt (Update oder altes Backup). */
export async function ensurePlanHistory(db: AppDB): Promise<void> {
  await db.transaction('rw', db.planHistory, db.settings, db.workouts, async () => {
    if ((await db.planHistory.count()) > 0) return
    const s = await db.settings.get('main')
    const first = await db.workouts.orderBy('startedAt').first()
    await db.planHistory.put({
      day: dayNumber(Math.min(first?.startedAt ?? Infinity, Date.now())),
      trainingDays: s?.trainingDays ?? DEFAULT_SETTINGS.trainingDays,
    })
  })
}

/** Workouts aus der Zeit vor dem XP-System nachträglich bewerten. Mehrfach aufrufbar. */
export async function backfillXp(db: AppDB): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets, db.xpLog, db.profile, db.planHistory, db.unlocks], async () => {
    const open = (await db.workouts.orderBy('startedAt').toArray()).filter((w) => w.xpFactor === undefined)
    for (const old of open) {
      const w = { ...old, ...(await workoutFactors(db, old.startedAt)) }
      await db.workouts.put(w)
      for (const s of await db.sets.where('workoutId').equals(w.id!).sortBy('loggedAt')) await awardSet(db, w, s)
      if (w.endedAt != null) await complete(db, w, w.endedAt, false)
    }
  })
}
