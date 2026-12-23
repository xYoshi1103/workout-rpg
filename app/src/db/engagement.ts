import { useLiveQuery } from 'dexie-react-hooks'
import { GOALS, LUCK, MILESTONES } from '../config/engagement'
import { getExercise } from '../config/exercises'
import { chestForWorkout, openChest } from '../game/chest'
import { TALENTS } from '../config/talents'
import { allMastery, type Mastery } from '../game/mastery'
import { bestWeight, goalState, type GoalState } from '../game/goals'
import { canBuyTalent, talentEffects, talentPointsEarned, talentPointsSpent } from '../game/hero'
import { levelFromXp } from '../game/level'
import { missedSpins, spinWheel, type SpinResult } from '../game/wheel'
import { dayNumber } from '../lib/date'
import type { AppDB } from './db'
import { db as appDb } from './db'
import { loadStreak } from './history'
import type { ChestRecord, GoalRecord, SpinRecord, WorkoutRecord } from './types'

/** Legt einen Dreh an. Jeder Anlass nur einmal (die ID trägt den Anlass). */
export async function grantSpin(db: AppDB, id: string, source: SpinRecord['source'], at: number, workoutId?: number): Promise<boolean> {
  if (await db.spins.get(id)) return false
  await db.spins.add({ id, source, earnedAt: at, workoutId })
  return true
}

/**
 * Nach einem gezählten Workout: Drehs für Plan, Mini-Boss, Rekord und Ziel-Etappen,
 * dazu der Stand der Ziele. `planned` = das Workout zählt voll in den Wochenplan (kein Mehrtraining).
 * Nur innerhalb einer Transaktion über alle Tabellen aufrufen.
 */
export async function settleEngagement(db: AppDB, w: WorkoutRecord, at: number, planned: boolean): Promise<void> {
  const profile = await db.profile.get('main')
  const fx = talentEffects(new Set(profile?.talents ?? []))
  const mine = await db.sets.where('workoutId').equals(w.id!).toArray()

  if (planned) {
    await grantSpin(db, `workout:${w.id}`, 'workout', at, w.id)
    if (fx.prSpin && mine.some((s) => s.prs?.length)) await grantSpin(db, `pr:${w.id}`, 'pr', at, w.id)
    if (mine.length) await grantChest(db, w, at)
    await grantLuck(db, w, at)
  }
  for (const q of await db.questLog.where('workoutId').equals(w.id!).toArray()) {
    if (q.id.startsWith('weekly-load:')) await grantSpin(db, `mini:${q.id}`, 'mini', at, w.id)
  }

  const all = await db.sets.toArray()
  for (const g of await db.goals.toArray()) {
    const st = goalState(g, bestWeight(all, g.exerciseId))
    for (let i = 0; i < st.reached; i++) await grantSpin(db, `goal:${g.id}:${i}`, 'goal', at, w.id)
    if (st.done && !g.reachedAt) await db.goals.update(g.id!, { reachedAt: at })
  }

  if (profile) {
    const level = levelFromXp(profile.xp).level
    if (level > (profile.maxLevel ?? 0)) await db.profile.update('main', { maxLevel: level })
    for (const m of MILESTONES) if (level >= m) await grantMilestone(db, w, at, m, profile.prestige ?? 0)
  }
}

export interface SpinOutcome {
  spinId: string
  result: SpinResult
}

async function rollResult(db: AppDB, rnd: () => number, now: number, jackpot = false): Promise<SpinResult> {
  const profile = await db.profile.get('main')
  const fx = talentEffects(new Set(profile?.talents ?? []))
  const unlocks = await db.unlocks.toArray()
  const done = (await db.workouts.toArray()).filter((x) => x.counted).map((x) => dayNumber(x.startedAt))
  const freezes = (await loadStreak(db, done, dayNumber(now))).freezes
  const prizes = (await db.spins.toArray()).filter((s) => s.spunAt != null).sort((a, b) => a.spunAt! - b.spunAt!).map((s) => s.prize ?? 'talent')
  return spinWheel({
    owned: new Set(unlocks.map((u) => u.item)), freezes, missed: missedSpins(prizes), pity: fx.pity, maxFreezes: fx.freezeStock, jackpot, rnd,
  })
}

/** Bucht den Gewinn eines Drehs. */
async function bookSpin(db: AppDB, spinId: string, result: SpinResult, now: number, extra: Partial<SpinRecord> = {}): Promise<void> {
  if (result.prize !== 'talent') await db.unlocks.add({ id: `spin:${spinId}`, item: result.prize, at: now })
  await db.spins.update(spinId, { spunAt: now, prize: result.prize, ...extra })
}

const OLDEST_OPEN = async (db: AppDB) =>
  (await db.spins.toArray()).filter((s) => s.spunAt == null).sort((a, b) => a.earnedAt - b.earnedAt)[0]

/** Dreht das Rad mit dem ältesten offenen Dreh und behält den Gewinn. null = kein Dreh übrig. */
export async function spinWheelNow(db: AppDB, rnd: () => number = Math.random, now = Date.now()): Promise<SpinOutcome | null> {
  return db.transaction('rw', db.tables, async () => {
    const next = await OLDEST_OPEN(db)
    if (!next) return null
    const result = await rollResult(db, rnd, now, next.source === 'milestone')
    await bookSpin(db, next.id, result, now)
    return { spinId: next.id, result }
  })
}

/* ---------- Behalten oder nochmal drehen ---------- */

export interface Pending extends SpinOutcome {
  /** Schon der zweite Wurf? Dann gilt er. */
  final: boolean
}

/**
 * Erster Wurf: der Gewinn steht fest, ist aber noch nicht gebucht. Er wird gespeichert,
 * damit man ihn nicht durch Verlassen der Seite verwerfen und neu würfeln kann.
 * Gibt es schon einen gespeicherten Wurf, kommt derselbe zurück.
 */
export async function rollSpin(db: AppDB, rnd: () => number = Math.random, now = Date.now()): Promise<Pending | null> {
  return db.transaction('rw', db.tables, async () => {
    const next = await OLDEST_OPEN(db)
    if (!next) return null
    if (next.rolled) return { spinId: next.id, result: next.rolled, final: false }
    const result = await rollResult(db, rnd, now, next.source === 'milestone')
    await db.spins.update(next.id, { rolled: result })
    return { spinId: next.id, result, final: false }
  })
}

/** Behält den ersten Wurf. */
export async function keepSpin(db: AppDB, spinId: string, now = Date.now()): Promise<SpinResult | null> {
  return db.transaction('rw', db.tables, async () => {
    const s = await db.spins.get(spinId)
    if (!s?.rolled || s.spunAt != null) return null
    await bookSpin(db, spinId, s.rolled, now, { rolled: undefined })
    return s.rolled
  })
}

/** Wirft neu. Der erste Wurf verfällt, der zweite gilt immer. */
export async function rerollSpin(db: AppDB, spinId: string, rnd: () => number = Math.random, now = Date.now()): Promise<SpinResult | null> {
  return db.transaction('rw', db.tables, async () => {
    const s = await db.spins.get(spinId)
    if (!s?.rolled || s.spunAt != null) return null
    const result = await rollResult(db, rnd, now, s.source === 'milestone')
    await bookSpin(db, spinId, result, now, { rolled: undefined, rerolled: true, skipped: s.rolled.prize })
    return result
  })
}

/* ---------- Rekord-Truhen ---------- */

/** Truhe für ein Workout mit echtem Rekord (höchstens eine). Nur für Plan-Workouts aufrufen. */
export async function grantChest(db: AppDB, w: WorkoutRecord, at: number): Promise<ChestRecord | null> {
  const id = `chest:${w.id}`
  if (await db.chests.get(id)) return null
  const mine = await db.sets.where('workoutId').equals(w.id!).toArray()
  const start = Math.min(...mine.map((s) => s.loggedAt))
  const before = (await db.sets.toArray()).filter((s) => s.workoutId !== w.id && s.loggedAt < start)
  const found = chestForWorkout(mine, before, (e) => getExercise(e).type === 'run')
  if (!found) return null
  const rec: ChestRecord = { id, tier: found.tier, earnedAt: at, workoutId: w.id!, exerciseId: found.exerciseId, improvement: found.improvement }
  await db.chests.add(rec)
  return rec
}

/* ---------- Glücksleiste und Meilensteine ---------- */

export interface Luck {
  /** Punkte seit der letzten Glückstruhe */
  filled: number
  goal: number
  /** Schon ausgegebene Glückstruhen */
  granted: number
}

/** Stand der Glücksleiste. Wird aus Plan-Workouts und Rekord-Truhen berechnet, ist also nie aus dem Takt. */
export async function luckState(db: AppDB): Promise<Luck & { points: number }> {
  const planned = (await db.spins.toArray()).filter((s) => s.source === 'workout').length
  const chests = await db.chests.toArray()
  const bonus = chests.filter((c) => !c.origin).reduce((a, c) => a + LUCK.perChest[c.tier], 0)
  const plannedIds = new Set((await db.spins.toArray()).filter((s) => s.source === 'workout').map((s) => s.workoutId))
  const cards = (await db.workouts.toArray()).filter((w) => w.draft?.played && plannedIds.has(w.id)).length
  const points = planned * LUCK.perPlannedWorkout + bonus + cards * LUCK.perCard
  const granted = chests.filter((c) => c.origin === 'luck').length
  return { points, goal: LUCK.goal, granted, filled: Math.max(0, Math.min(LUCK.goal, points - granted * LUCK.goal)) }
}

/** Ist die Leiste voll, gibt es eine garantierte Goldtruhe. Nur für Plan-Workouts aufrufen. */
export async function grantLuck(db: AppDB, w: WorkoutRecord, at: number): Promise<number> {
  const st = await luckState(db)
  let n = st.granted
  let made = 0
  while ((n + 1) * LUCK.goal <= st.points) {
    n++
    const id = `luck:${n}`
    if (await db.chests.get(id)) continue
    await db.chests.add({ id, tier: 'gold', earnedAt: at, workoutId: w.id!, exerciseId: '', improvement: 0, origin: 'luck' })
    made++
  }
  return made
}

/** Jackpot bei einem Level-Meilenstein: ein Dreh mit garantiertem Sammelstück plus eine Goldtruhe. Einmal je Spielstand. */
export async function grantMilestone(db: AppDB, w: WorkoutRecord, at: number, level: number, prestige: number): Promise<boolean> {
  const id = `milestone:${prestige}:${level}`
  if (!(await grantSpin(db, id, 'milestone', at, w.id))) return false
  if (!(await db.chests.get(id))) {
    await db.chests.add({ id, tier: 'gold', earnedAt: at, workoutId: w.id!, exerciseId: '', improvement: 0, origin: 'milestone' })
  }
  return true
}

export interface Opened {
  chest: ChestRecord
  loot: string[]
}

/** Öffnet eine Truhe und bucht die Funde. */
export async function openChestNow(db: AppDB, id: string, rnd: () => number = Math.random, now = Date.now()): Promise<Opened | null> {
  return db.transaction('rw', db.tables, async () => {
    const chest = await db.chests.get(id)
    if (!chest || chest.openedAt != null) return null
    const profile = await db.profile.get('main')
    const fx = talentEffects(new Set(profile?.talents ?? []))
    const owned = new Set((await db.unlocks.toArray()).map((u) => u.item))
    const done = (await db.workouts.toArray()).filter((x) => x.counted).map((x) => dayNumber(x.startedAt))
    const freezes = (await loadStreak(db, done, dayNumber(now))).freezes
    const trained = [...new Set((await db.sets.toArray()).filter((s) => !s.warmup).map((s) => s.exerciseId))].filter((e) => getExercise(e).type !== 'run')
    const shinable = trained.filter((e) => !owned.has(`shine:${e}`))
    const loot = openChest({ tier: chest.tier, owned, freezes, maxFreezes: fx.freezeStock, shinable, rnd })
    for (const [n, item] of loot.entries()) await db.unlocks.add({ id: `${id}:${n}`, item, at: now })
    const opened = { ...chest, openedAt: now, loot }
    await db.chests.put(opened)
    return { chest: opened, loot }
  })
}

/* ---------- Talente ---------- */

export interface HeroState {
  talents: ReadonlySet<string>
  earned: number
  spent: number
  left: number
}

export function heroState(maxLevel: number, wheelHits: number, talents: readonly string[]): HeroState {
  const owned = new Set(talents)
  const earned = talentPointsEarned(maxLevel, wheelHits)
  const spent = talentPointsSpent(owned)
  return { talents: owned, earned, spent, left: earned - spent }
}

export async function buyTalent(db: AppDB, id: string): Promise<boolean> {
  return db.transaction('rw', db.profile, db.spins, async () => {
    const t = TALENTS.find((x) => x.id === id)
    const p = await db.profile.get('main')
    if (!t || !p) return false
    const hits = (await db.spins.toArray()).filter((s) => s.prize === 'talent').length
    const st = heroState(Math.max(p.maxLevel ?? 0, levelFromXp(p.xp).level), hits, p.talents ?? [])
    if (canBuyTalent(t, st.talents, st.left) !== 'ok') return false
    await db.profile.update('main', { talents: [...(p.talents ?? []), id] })
    return true
  })
}

/** Talente kostenlos neu verteilen. */
export const resetTalents = (db: AppDB) => db.profile.update('main', { talents: [] })

/* ---------- Ziele ---------- */

export async function addGoal(db: AppDB, exerciseId: string, targetKg: number, now = Date.now()): Promise<boolean> {
  return db.transaction('rw', db.goals, db.sets, async () => {
    const startKg = bestWeight(await db.sets.where('exerciseId').equals(exerciseId).toArray(), exerciseId)
    const active = (await db.goals.toArray()).filter((g) => !g.reachedAt)
    if (targetKg <= startKg || active.length >= GOALS.maxActive) return false
    await db.goals.add({ exerciseId, startKg, targetKg, createdAt: now })
    return true
  })
}

export const removeGoal = (db: AppDB, id: number) => db.goals.delete(id)

/* ---------- Hooks ---------- */

export interface GoalView {
  goal: GoalRecord
  state: GoalState
}

export function useGoals(): GoalView[] | undefined {
  return useLiveQuery(async () => {
    const sets = await appDb.sets.toArray()
    return (await appDb.goals.toArray()).map((goal) => ({ goal, state: goalState(goal, bestWeight(sets, goal.exerciseId)) }))
  }, [])
}

export function useMastery(): Mastery[] | undefined {
  return useLiveQuery(async () => allMastery(await appDb.sets.toArray()), [])
}

export function useSpins(): { open: number; spun: SpinRecord[]; pending?: SpinRecord; next?: SpinRecord } | undefined {
  return useLiveQuery(async () => {
    const all = await appDb.spins.toArray()
    const open = all.filter((s) => s.spunAt == null).sort((a, b) => a.earnedAt - b.earnedAt)
    return {
      open: open.length,
      spun: all.filter((s) => s.spunAt != null).sort((a, b) => b.spunAt! - a.spunAt!),
      pending: open[0]?.rolled ? open[0] : undefined,
      next: open[0],
    }
  }, [])
}

export function useLuck(): Luck | undefined {
  return useLiveQuery(async () => luckState(appDb), [])
}

export function useChests(): { waiting: ChestRecord[]; opened: ChestRecord[] } | undefined {
  return useLiveQuery(async () => {
    const all = await appDb.chests.toArray()
    return {
      waiting: all.filter((c) => c.openedAt == null).sort((a, b) => a.earnedAt - b.earnedAt),
      opened: all.filter((c) => c.openedAt != null).sort((a, b) => b.openedAt! - a.openedAt!),
    }
  }, [])
}

/** Exercise-IDs, deren Karte glänzt. */
export function useShines(): ReadonlySet<string> | undefined {
  return useLiveQuery(async () => new Set((await appDb.unlocks.where('item').startsWith('shine:').toArray()).map((u) => u.item.slice(6))), [])
}

export function useHero(): HeroState | undefined {
  return useLiveQuery(async () => {
    const p = await appDb.profile.get('main')
    if (!p) return undefined
    const hits = (await appDb.spins.toArray()).filter((s) => s.prize === 'talent').length
    return heroState(Math.max(p.maxLevel ?? 0, levelFromXp(p.xp).level), hits, p.talents ?? [])
  }, [])
}
