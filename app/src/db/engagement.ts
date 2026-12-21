import { useLiveQuery } from 'dexie-react-hooks'
import { GOALS } from '../config/engagement'
import { TALENTS } from '../config/talents'
import { allMastery, type Mastery } from '../game/mastery'
import { bestWeight, goalState, type GoalState } from '../game/goals'
import { canBuyTalent, talentEffects, talentPointsEarned, talentPointsSpent } from '../game/hero'
import { journeyAt } from '../game/journey'
import { levelFromXp } from '../game/level'
import { missedSpins, spinWheel, type SpinResult } from '../game/wheel'
import { dayNumber } from '../lib/date'
import type { AppDB } from './db'
import { db as appDb } from './db'
import { loadStreak } from './history'
import type { GoalRecord, SpinRecord, WorkoutRecord } from './types'

/** Legt einen Dreh an. Jeder Anlass nur einmal (die ID trägt den Anlass). */
export async function grantSpin(db: AppDB, id: string, source: SpinRecord['source'], at: number, workoutId?: number): Promise<boolean> {
  if (await db.spins.get(id)) return false
  await db.spins.add({ id, source, earnedAt: at, workoutId })
  return true
}

/**
 * Nach einem gezählten Workout: Drehs für Plan, Mini-Boss, Rekord, Ziel-Etappen und neue Regionen,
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
    const regions = journeyAt(level, profile.prestige ?? 0).index
    for (let i = 1; i <= regions; i++) await grantSpin(db, `region:${i}`, 'region', at)
  }
}

export interface SpinOutcome {
  spinId: string
  result: SpinResult
}

/** Dreht das Rad mit dem ältesten offenen Dreh. null = kein Dreh übrig. */
export async function spinWheelNow(db: AppDB, rnd: () => number = Math.random, now = Date.now()): Promise<SpinOutcome | null> {
  return db.transaction('rw', db.tables, async () => {
    const open = (await db.spins.toArray()).filter((s) => s.spunAt == null).sort((a, b) => a.earnedAt - b.earnedAt)
    const next = open[0]
    if (!next) return null
    const profile = await db.profile.get('main')
    const fx = talentEffects(new Set(profile?.talents ?? []))
    const unlocks = await db.unlocks.toArray()
    const done = (await db.workouts.toArray()).filter((x) => x.counted).map((x) => dayNumber(x.startedAt))
    const freezes = (await loadStreak(db, done, dayNumber(now))).freezes
    const prizes = (await db.spins.toArray()).filter((s) => s.spunAt != null).sort((a, b) => a.spunAt! - b.spunAt!).map((s) => s.prize ?? 'talent')
    const result = spinWheel({
      owned: new Set(unlocks.map((u) => u.item)), freezes, missed: missedSpins(prizes), pity: fx.pity, maxFreezes: fx.freezeStock, rnd,
    })
    if (result.prize !== 'talent') await db.unlocks.add({ id: `spin:${next.id}`, item: result.prize, at: now })
    await db.spins.update(next.id, { spunAt: now, prize: result.prize })
    return { spinId: next.id, result }
  })
}

/* ---------- Talente und Ausrüstung ---------- */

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

export const equipGear = async (db: AppDB, slot: string, id: string) => {
  const p = await db.profile.get('main')
  await db.profile.update('main', { gear: { ...(p?.gear ?? {}), [slot]: id } })
}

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

export function useSpins(): { open: number; spun: SpinRecord[] } | undefined {
  return useLiveQuery(async () => {
    const all = await appDb.spins.toArray()
    return { open: all.filter((s) => s.spunAt == null).length, spun: all.filter((s) => s.spunAt != null).sort((a, b) => b.spunAt! - a.spunAt!) }
  }, [])
}

export function useHero(): HeroState | undefined {
  return useLiveQuery(async () => {
    const p = await appDb.profile.get('main')
    if (!p) return undefined
    const hits = (await appDb.spins.toArray()).filter((s) => s.prize === 'talent').length
    return heroState(Math.max(p.maxLevel ?? 0, levelFromXp(p.xp).level), hits, p.talents ?? [])
  }, [])
}
