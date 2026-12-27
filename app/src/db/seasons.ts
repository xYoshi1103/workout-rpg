import { useLiveQuery } from 'dexie-react-hooks'
import { BASE_DAYS_PER_WEEK, DROPS } from '../config/balance'
import { SEASON_PATH } from '../config/seasons'
import { pickDrop, rollDrop } from '../game/drops'
import { workoutFact, type WorkoutFact } from '../game/facts'
import type { ReviewData } from '../game/review'
import { seasonState, stageItem, type SeasonContext, type SeasonState } from '../game/season'
import { dayNumber } from '../lib/date'
import type { AppDB } from './db'
import { db as appDb } from './db'
import { settleEngagement } from './engagement'
import { settleMine } from './mine'
import { loadStreak } from './history'
import { DEFAULT_SETTINGS } from './settings-defaults'
import type { SetRecord, WorkoutRecord } from './types'

export async function loadFacts(db: AppDB): Promise<WorkoutFact[]> {
  const by = new Map<number, SetRecord[]>()
  for (const s of await db.sets.toArray()) {
    const list = by.get(s.workoutId)
    if (list) list.push(s)
    else by.set(s.workoutId, [s])
  }
  return (await db.workouts.orderBy('startedAt').toArray()).map((w) => workoutFact(w, by.get(w.id!) ?? []))
}

export async function seasonContext(db: AppDB, today: number): Promise<SeasonContext> {
  const s = { ...DEFAULT_SETTINGS, ...(await db.settings.get('main')) }
  const log = await db.questLog.toArray()
  return {
    anchorDay: dayNumber((await db.profile.get('main'))?.createdAt ?? Date.now()),
    today,
    daysPerWeek: s.trainingDays.length,
    focus: s.focus,
    workouts: await loadFacts(db),
    // Die ID trägt den Tag der Quest (auch wenn das Workout nach Mitternacht endet)
    dailyQuestDays: log.filter((q) => q.kind === 'daily').map((q) => Number(q.id.split(':')[1])),
    loggedQuests: new Set(log.filter((q) => q.kind === 'season').map((q) => q.id)),
  }
}

/** Zählt dieses Workout voll in den Wochenplan? Extra-Einheiten haben keine Fundchance. */
export const planShare = (w: WorkoutRecord) => {
  const share = w.share ?? 0
  return (w.xpFactor ?? 0) >= share * BASE_DAYS_PER_WEEK * 0.99 ? share : 0
}

/**
 * Nach einem gezählten Workout: Saison-Quests, Saison-Stufen, Willkommensgeschenk und Fund.
 * Nur innerhalb einer Transaktion über alle Tabellen aufrufen.
 */
export async function settleCollectibles(db: AppDB, w: WorkoutRecord, at: number, rnd: () => number): Promise<void> {
  const today = dayNumber(w.startedAt)
  const rows = await db.unlocks.toArray()
  const claimed = new Set(rows.map((r) => r.id))
  const owned = new Set(rows.map((r) => r.item))
  const done = (await db.workouts.toArray()).filter((x) => x.counted)
  let freezes = (await loadStreak(db, done.map((x) => dayNumber(x.startedAt)), today)).freezes

  const give = async (id: string, item: string) => {
    await db.unlocks.add({ id, item, at, workoutId: w.id })
    claimed.add(id)
    owned.add(item)
    if (item === 'freeze') freezes++
  }

  const season = seasonState(await seasonContext(db, today))
  for (const q of season.quests) {
    if (!q.done || (await db.questLog.get(q.id))) continue
    await db.questLog.add({ id: q.id, kind: 'season', title: q.title, unit: q.unit, target: q.target, completedAt: at, xp: 0, workoutId: w.id })
  }
  for (const { stage } of SEASON_PATH) {
    const id = `stage:${season.info.index}:${stage}`
    if (stage > season.stage || claimed.has(id)) continue
    const planned = stageItem(season.info, stage)!
    // Ab Runde 2 gibt es statt schon vorhandener Stücke eine Überraschung
    const item = planned === 'drop' || owned.has(planned) ? pickDrop(owned, freezes, rnd, DROPS.maxFreezeStock) : planned
    if (item) await give(id, item)
  }

  if ((w.comebackMult ?? 1) > 1) {
    const last = rows.filter((r) => r.id.startsWith('comeback:')).reduce((a, r) => Math.max(a, r.at), 0)
    if (at - last > DROPS.comebackGiftDays * 86400000) await give(`comeback:${w.id}`, 'freeze')
  }

  const drops = rows.filter((r) => r.id.startsWith('drop:'))
  const lastDrop = drops.reduce((a, r) => Math.max(a, r.at), 0)
  const item = rollDrop({
    share: planShare(w),
    weeksSinceLast: done.filter((x) => x.id === w.id || x.startedAt > lastDrop).reduce((a, x) => a + planShare(x), 0),
    owned, freezes, rnd,
    hadDrop: drops.length > 0,
    chanceMult: 1,
    maxStock: DROPS.maxFreezeStock,
  })
  if (item) await give(`drop:${w.id}`, item)

  const planned = planShare(w) > 0
  await settleEngagement(db, w, at, planned)
  // Auch über dem Wochenplan: Cardio bringt dort noch einen Teil
  await settleMine(db, w, at, rnd)
}

export function useSeason(today: number): SeasonState | undefined {
  return useLiveQuery(async () => seasonState(await seasonContext(appDb, today)), [today])
}

/** Schon abgeholte Anlässe (z. B. 'stage:0:4') mit dem jeweiligen Stück. */
export function useClaims(): ReadonlyMap<string, string> | undefined {
  return useLiveQuery(async () => new Map((await appDb.unlocks.toArray()).map((u) => [u.id, u.item])), [])
}

export async function loadReviewData(db: AppDB, today: number): Promise<ReviewData> {
  return {
    workouts: await loadFacts(db),
    xpLog: await db.xpLog.toArray(),
    quests: await db.questLog.toArray(),
    achievementTimes: (await db.achievements.toArray()).map((a) => a.unlockedAt),
    plan: await db.planHistory.orderBy('day').toArray(),
    today,
  }
}

export function useReviewData(today: number): ReviewData | undefined {
  return useLiveQuery(() => loadReviewData(appDb, today), [today])
}
