import { useLiveQuery } from 'dexie-react-hooks'
import { GOALS, LUCK, MILESTONES, type ChestOrigin } from '../config/engagement'
import { getExercise } from '../config/exercises'
import { chestForWorkout, openChest } from '../game/chest'
import { allMastery, canPrestige, masteryOf, masteryPoints, type Mastery } from '../game/mastery'
import { bestWeight, goalState, type GoalState } from '../game/goals'
import { levelFromXp } from '../game/level'
import { dayNumber } from '../lib/date'
import type { AppDB } from './db'
import { db as appDb } from './db'
import { loadStreak } from './history'
import { findTreasure } from './mine'
import type { ChestRecord, GoalRecord, TreasureRecord, WorkoutRecord } from './types'

/** Zusätzliche Kiste (Ziel-Etappe, Mini-Boss, Meilenstein). Jeder Anlass nur einmal, auch gegenüber früheren Drehs gleicher ID. */
export async function grantBonusChest(
  db: AppDB, id: string, origin: ChestOrigin, tier: ChestRecord['tier'], at: number, workoutId: number, exerciseId = '',
): Promise<boolean> {
  if ((await db.chests.get(id)) || (await db.spins.get(id))) return false
  await db.chests.add({ id, tier, earnedAt: at, workoutId, exerciseId, improvement: 0, origin })
  return true
}

/**
 * Nach einem gezählten Workout: Glücksleiste, Rekord-Kiste, Kisten für Mini-Boss und Ziel-Etappen
 * und der Stand der Ziele. `planned` = das Workout zählt voll in den Wochenplan (kein Mehrtraining).
 * Nur innerhalb einer Transaktion über alle Tabellen aufrufen.
 */
export async function settleEngagement(db: AppDB, w: WorkoutRecord, at: number, planned: boolean): Promise<void> {
  const profile = await db.profile.get('main')
  const mine = await db.sets.where('workoutId').equals(w.id!).toArray()

  if (planned) {
    await db.workouts.update(w.id!, { planned: true })
    if (mine.length) await grantChest(db, w, at)
    await grantLuck(db, w, at)
  }
  for (const q of await db.questLog.where('workoutId').equals(w.id!).toArray()) {
    if (q.id.startsWith('weekly-load:')) await grantBonusChest(db, `mini:${q.id}`, 'mini', 'wood', at, w.id!)
  }

  const all = await db.sets.toArray()
  for (const g of await db.goals.toArray()) {
    const st = goalState(g, bestWeight(all, g.exerciseId))
    for (let i = 0; i < st.reached; i++) await grantBonusChest(db, `goal:${g.id}:${i}`, 'goal', 'wood', at, w.id!, g.exerciseId)
    if (st.done && !g.reachedAt) await db.goals.update(g.id!, { reachedAt: at })
  }

  if (profile) {
    const level = levelFromXp(profile.xp).level
    if (level > (profile.maxLevel ?? 0)) await db.profile.update('main', { maxLevel: level })
    for (const m of MILESTONES) if (level >= m) await grantMilestone(db, w, at, m, profile.prestige ?? 0)
  }
}

/**
 * Das Glücksrad gibt es nicht mehr. Offene Drehs werden einmalig zu Holzkisten.
 * Sicher mehrfach aufrufbar. Gibt zurück, wie viele umgewandelt wurden.
 */
export async function convertOpenSpins(db: AppDB, now = Date.now()): Promise<number> {
  return db.transaction('rw', db.spins, db.chests, async () => {
    const open = (await db.spins.toArray()).filter((s) => s.spunAt == null)
    for (const s of open) {
      const id = `spin:${s.id}`
      if (!(await db.chests.get(id))) {
        await db.chests.add({ id, tier: 'wood', earnedAt: s.earnedAt, workoutId: s.workoutId ?? 0, exerciseId: '', improvement: 0, origin: 'spin' })
      }
      await db.spins.update(s.id, { spunAt: now, prize: 'chest', rolled: undefined })
    }
    return open.length
  })
}

/** Karte ins Prestige schicken. Sätze und Rekorde bleiben, nur die Kartenstufe beginnt neu. */
export async function prestigeCard(db: AppDB, exerciseId: string): Promise<boolean> {
  return db.transaction('rw', db.sets, db.profile, async () => {
    const profile = await db.profile.get('main')
    const sets = await db.sets.toArray()
    const all = profile?.cardPrestige ?? {}
    if (!profile || !canPrestige(masteryOf(exerciseId, sets, all))) return false
    const points = masteryPoints(sets.filter((s) => s.exerciseId === exerciseId))
    await db.profile.update('main', { cardPrestige: { ...all, [exerciseId]: [...(all[exerciseId] ?? []), points] } })
    return true
  })
}

/* ---------- Rekord-Kisten ---------- */

/** Kiste für ein Workout mit echtem Rekord (höchstens eine). Nur für Plan-Workouts aufrufen. */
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
  /** Punkte seit der letzten Glückskiste */
  filled: number
  goal: number
  /** Schon ausgegebene Glückskisten */
  granted: number
}

/** Stand der Glücksleiste. Wird aus Plan-Workouts und Rekord-Kisten berechnet, ist also nie aus dem Takt. */
export async function luckState(db: AppDB): Promise<Luck & { points: number; spent: number }> {
  // Geplante Workouts: neue tragen das Merkmal selbst, ältere stehen als Dreh-Eintrag im Verlauf.
  const plannedIds = new Set<number | undefined>([
    ...(await db.spins.toArray()).filter((s) => s.source === 'workout').map((s) => s.workoutId),
    ...(await db.workouts.toArray()).filter((w) => w.planned).map((w) => w.id),
  ])
  const planned = plannedIds.size
  const chests = await db.chests.toArray()
  const bonus = chests.filter((c) => !c.origin).reduce((a, c) => a + LUCK.perChest[c.tier], 0)
  const cards = (await db.workouts.toArray()).filter((w) => w.draft?.played && plannedIds.has(w.id)).reduce((a, w) => a + (w.draft?.points ?? 1), 0)
  const points = planned * LUCK.perPlannedWorkout + bonus + cards * LUCK.perCard
  const lucky = chests.filter((c) => c.origin === 'luck')
  // Frühere Glückskisten kosteten weniger: Der Stand der Leiste bleibt so bei der Umstellung erhalten
  const spent = lucky.reduce((a, c) => a + (c.cost ?? LUCK.oldGoal), 0)
  return { points, spent, goal: LUCK.goal, granted: lucky.length, filled: Math.max(0, Math.min(LUCK.goal, points - spent)) }
}

/** Ist die Leiste voll, gibt es eine garantierte Goldkiste. Nur für Plan-Workouts aufrufen. */
export async function grantLuck(db: AppDB, w: WorkoutRecord, at: number): Promise<number> {
  const st = await luckState(db)
  let n = st.granted + 1
  let made = 0
  for (let rest = st.points - st.spent; rest >= LUCK.goal; rest -= LUCK.goal) {
    while (await db.chests.get(`luck:${n}`)) n++
    await db.chests.add({ id: `luck:${n}`, cost: LUCK.goal, tier: 'gold', earnedAt: at, workoutId: w.id!, exerciseId: '', improvement: 0, origin: 'luck' })
    made++
  }
  return made
}

/** Jackpot bei einem Level-Meilenstein: eine Goldkiste. Einmal je Spielstand. */
export async function grantMilestone(db: AppDB, w: WorkoutRecord, at: number, level: number, prestige: number): Promise<boolean> {
  return grantBonusChest(db, `milestone:${prestige}:${level}`, 'milestone', 'gold', at, w.id!)
}

export interface Opened {
  chest: ChestRecord
  loot: string[]
  /** Jede Kiste enthält genau einen Schatz: verkaufen oder behalten */
  treasure: TreasureRecord
}

/** Öffnet eine Kiste und bucht die Funde. */
export async function openChestNow(db: AppDB, id: string, rnd: () => number = Math.random, now = Date.now()): Promise<Opened | null> {
  return db.transaction('rw', db.tables, async () => {
    const chest = await db.chests.get(id)
    if (!chest || chest.openedAt != null) return null
    const owned = new Set((await db.unlocks.toArray()).map((u) => u.item))
    const done = (await db.workouts.toArray()).filter((x) => x.counted).map((x) => dayNumber(x.startedAt))
    const freezes = (await loadStreak(db, done, dayNumber(now))).freezes
    const trained = [...new Set((await db.sets.toArray()).filter((s) => !s.warmup).map((s) => s.exerciseId))].filter((e) => getExercise(e).type !== 'run')
    const shinable = trained.filter((e) => !owned.has(`shine:${e}`))
    const loot = openChest({ tier: chest.tier, owned, freezes, shinable, rnd })
    for (const [n, item] of loot.entries()) await db.unlocks.add({ id: `${id}:${n}`, item, at: now })
    const opened = { ...chest, openedAt: now, loot }
    await db.chests.put(opened)
    return { chest: opened, loot, treasure: await findTreasure(db, opened, rnd, now) }
  })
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
  return useLiveQuery(async () => allMastery(await appDb.sets.toArray(), (await appDb.profile.get('main'))?.cardPrestige), [])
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
