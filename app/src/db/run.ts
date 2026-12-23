import { useLiveQuery } from 'dexie-react-hooks'
import { getExercise } from '../config/exercises'
import { CARD_BY_ID, unlockedCards, type CardType } from '../config/draft'
import { RUN } from '../config/run'
import {
  applyReward, bestOneRm, bossOutcome, comboSize, comboState, drawRelics, drawRewards, phaseWeek, runChest, runMoment, RUN_DAYS,
  starterDeck, weekRange, type BossOutcome, type RunMoment,
} from '../game/run'
import { dayNumber } from '../lib/date'
import type { AppDB } from './db'
import { db as appDb } from './db'
import { grantBonusChest } from './engagement'
import type { RunRecord, RunResult, WorkoutRecord } from './types'

const openRun = async (db: AppDB): Promise<RunRecord | undefined> => (await db.runs.toArray()).find((r) => r.endedDay == null)

/** Der Run, der an diesem Tag läuft. Abgelaufene Runs zählen nicht mehr, auch wenn sie noch nicht abgerechnet sind. */
export async function activeRun(db: AppDB, day: number): Promise<RunRecord | undefined> {
  const r = await openRun(db)
  return r && runMoment(r.startDay, day) ? r : undefined
}

const isDone = (r: RunRecord) => !r.abandoned && (r.result?.workouts ?? 0) >= RUN.minWorkouts
export const runsDone = async (db: AppDB): Promise<number> => (await db.runs.toArray()).filter(isDone).length

export interface BossCandidate {
  id: string
  best: number
}

/** Grundübungen mit Gewicht, die du schon trainiert hast, stärkste zuerst. */
export async function bossCandidates(db: AppDB, today: number): Promise<BossCandidate[]> {
  const sets = await db.sets.toArray()
  return [...new Set(sets.map((s) => s.exerciseId))]
    .filter((id) => getExercise(id).type === 'compound' && !getExercise(id).bodyKg && !getExercise(id).timed)
    .map((id) => {
      const mine = sets.filter((s) => s.exerciseId === id)
      const recent = bestOneRm(mine.filter((s) => dayNumber(s.loggedAt) > today - RUN.bestWindowDays))
      return { id, best: recent || bestOneRm(mine) }
    })
    .filter((c) => c.best > 0)
    .sort((a, b) => b.best - a.best)
}

export async function startRun(db: AppDB, bossExerciseId: string, today: number, rnd: () => number = Math.random): Promise<number | null> {
  return db.transaction('rw', db.tables, async () => {
    if (await openRun(db)) return null
    const boss = (await bossCandidates(db, today)).find((c) => c.id === bossExerciseId)
    if (!boss) return null
    const id = await db.runs.add({
      startDay: today, bossExerciseId, startBest: boss.best, deck: starterDeck(), relics: [], relicOffers: [{ offer: drawRelics([], rnd) }], rewards: [],
    })
    // Die leichte Woche nutzt die vorhandene Funktion: Vorschläge sinken, Gewichte zählen später nicht als Grundlage.
    const p = await db.profile.get('main')
    await db.profile.update('main', { deloads: [...(p?.deloads ?? []), { ...weekRange(today, phaseWeek('light')), run: id }] })
    return id
  })
}

export async function abandonRun(db: AppDB, id: number, today: number): Promise<void> {
  await db.transaction('rw', db.runs, db.profile, async () => {
    const r = await db.runs.get(id)
    if (!r || r.endedDay != null) return
    await db.runs.update(id, { endedDay: today, abandoned: true })
    const p = await db.profile.get('main')
    await db.profile.update('main', {
      deloads: (p?.deloads ?? []).map((d) => (d.run === id && d.to >= today ? { ...d, to: today - 1 } : d)).filter((d) => d.to >= d.from),
    })
  })
}

const inRange = (w: WorkoutRecord, from: number, to: number) => {
  const d = dayNumber(w.startedAt)
  return d >= from && d <= to
}

/** Beste Leistung gegen den Boss in der Boss-Woche. `live` nimmt das laufende Workout dazu (nur Anzeige). */
async function bossScore(db: AppDB, r: RunRecord, live: boolean): Promise<number> {
  const { from, to } = weekRange(r.startDay, phaseWeek('boss'))
  const ids = new Set((await db.workouts.toArray()).filter((w) => inRange(w, from, to) && (w.counted || (live && w.endedAt == null))).map((w) => w.id!))
  return bestOneRm((await db.sets.where('exerciseId').equals(r.bossExerciseId).toArray()).filter((s) => ids.has(s.workoutId)))
}

const playedCards = async (db: AppDB, from: number, to: number) =>
  (await db.workouts.toArray()).filter((w) => w.planned && w.draft?.played && w.draft.picked && inRange(w, from, to)).map((w) => w.draft!.picked!)

const countWorkouts = async (db: AppDB, r: RunRecord, last: number) =>
  (await db.workouts.toArray()).filter((w) => w.counted && inRange(w, r.startDay, last)).length

/** Schließt einen Run ab: Ergebnis, Truhe, neue Karten. Endet immer positiv. */
async function closeRun(db: AppDB, r: RunRecord, today: number, now: number): Promise<RunResult> {
  const last = Math.min(today, r.startDay + RUN_DAYS - 1)
  const workouts = await countWorkouts(db, r, last)
  const score = await bossScore(db, r, false)
  const outcome = bossOutcome(score, r.startBest)
  const before = await runsDone(db)
  const known = new Set(unlockedCards(before).map((c) => c.id))
  const result: RunResult = {
    workouts,
    cards: (await playedCards(db, r.startDay, last)).length,
    combos: (await db.chests.toArray()).filter((c) => c.id.startsWith(`combo:${r.id}:`)).length,
    bossScore: score,
    outcome,
    unlocked: workouts >= RUN.minWorkouts ? unlockedCards(before + 1).filter((c) => !known.has(c.id)).map((c) => c.id) : [],
  }
  await db.runs.update(r.id!, { endedDay: last, result })
  const tier = runChest(workouts, outcome)
  if (tier) await grantBonusChest(db, `run:${r.id}`, 'run', tier, now, 0, r.bossExerciseId)
  return result
}

/** Tagesabgleich: abgelaufenen Run abrechnen, zweites Relikt anbieten. Mehrfach aufrufbar. */
export async function tickRun(db: AppDB, today: number, now = Date.now(), rnd: () => number = Math.random): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    const r = await openRun(db)
    if (!r) return
    const m = runMoment(r.startDay, today)
    if (!m) {
      // Über Mitternacht offenes Workout aus der Boss-Woche erst zu Ende bringen lassen
      const open = (await db.workouts.toArray()).some((w) => w.endedAt == null && inRange(w, r.startDay, r.startDay + RUN_DAYS - 1))
      if (today >= r.startDay + RUN_DAYS && !open) await closeRun(db, r, today, now)
      return
    }
    const due = RUN.relicWeeks.filter((w) => m.week >= w).length
    if (r.relicOffers.length < due && r.relicOffers.every((o) => o.picked)) {
      await db.runs.update(r.id!, { relicOffers: [...r.relicOffers, { offer: drawRelics(r.relics, rnd) }] })
    }
  })
}

/**
 * In der Boss-Woche darfst du abschließen, sobald der Boss herausgefordert wurde und genug Einheiten da sind.
 * Mit zu wenigen Einheiten bleibt der Run offen, sonst ginge die Truhe verloren, die diese Woche noch möglich ist.
 */
export async function finishRun(db: AppDB, id: number, today: number, now = Date.now()): Promise<RunResult | null> {
  return db.transaction('rw', db.tables, async () => {
    const r = await db.runs.get(id)
    if (!r || r.endedDay != null || runMoment(r.startDay, today)?.phase !== 'boss') return null
    if (bossOutcome(await bossScore(db, r, false), r.startBest) === 'none') return null
    if ((await countWorkouts(db, r, today)) < RUN.minWorkouts) return null
    return closeRun(db, r, today, now)
  })
}

export async function pickRelic(db: AppDB, id: number, relicId: string): Promise<boolean> {
  return db.transaction('rw', db.runs, async () => {
    const r = await db.runs.get(id)
    const i = r?.relicOffers.findIndex((o) => !o.picked) ?? -1
    if (!r || r.endedDay != null || i < 0 || !r.relicOffers[i].offer.includes(relicId)) return false
    await db.runs.update(id, {
      relics: [...r.relics, relicId],
      relicOffers: r.relicOffers.map((o, k) => (k === i ? { ...o, picked: relicId } : o)),
    })
    return true
  })
}

/** Wählt eine Belohnung für das Deck. `option` null = verzichten, das Deck bleibt schlank. */
export async function pickReward(db: AppDB, id: number, workoutId: number, option: string | null): Promise<boolean> {
  return db.transaction('rw', db.runs, async () => {
    const r = await db.runs.get(id)
    const reward = r?.rewards.find((x) => x.workoutId === workoutId)
    if (!r || r.endedDay != null || !reward || reward.done != null || (option && !reward.offer.includes(option))) return false
    await db.runs.update(id, {
      deck: option ? applyReward(r.deck, option) : r.deck,
      rewards: r.rewards.map((x) => (x.workoutId === workoutId ? { ...x, done: option ?? '' } : x)),
    })
    return true
  })
}

/** Nach einem Plan-Workout im Run: Deck-Belohnung und Kombo. Nur innerhalb einer Transaktion über alle Tabellen. */
export async function settleRunWorkout(db: AppDB, w: WorkoutRecord, at: number, rnd: () => number): Promise<void> {
  const day = dayNumber(w.startedAt)
  const r = await activeRun(db, day)
  const m = r && runMoment(r.startDay, day)
  if (!r || !m) return
  if (!r.rewards.some((x) => x.workoutId === w.id)) {
    const open = r.rewards.filter((x) => x.done == null).flatMap((x) => x.offer)
    const offer = drawRewards(r.deck, await runsDone(db), rnd, open)
    if (offer.length) await db.runs.update(r.id!, { rewards: [...r.rewards, { workoutId: w.id!, offer }] })
  }
  const { from, to } = weekRange(r.startDay, m.week)
  const days = (await db.settings.get('main'))?.trainingDays.length ?? RUN.comboSize
  if (comboState(await playedCards(db, from, to), comboSize(days)).done) {
    await grantBonusChest(db, `combo:${r.id}:${m.week}`, 'combo', r.relics.includes('muenze') ? 'silver' : 'wood', at, w.id!)
  }
}

/** Workout gelöscht: eine noch offene Belohnung verfällt, das Deck bleibt. */
export async function dropReward(db: AppDB, workoutId: number): Promise<void> {
  for (const r of await db.runs.toArray()) {
    const rewards = r.rewards.filter((x) => x.workoutId !== workoutId || x.done != null)
    if (rewards.length !== r.rewards.length) await db.runs.update(r.id!, { rewards })
  }
}

export interface RunView {
  run: RunRecord
  moment: RunMoment
  /** Bestes 1RM gegen den Boss in der Boss-Woche, laufendes Workout eingeschlossen */
  score: number
  outcome: BossOutcome
  /** Abschließen möglich (nur gezählte Einheiten) */
  canFinish: boolean
  /** Gezählte Einheiten in diesem Run */
  workouts: number
  combo: { count: Record<CardType, number>; done: CardType | null; size: number }
  /** Offene Entscheidungen (Relikt, Belohnungen) */
  pending: number
}

/** null = kein laufender Run */
export function useRun(day: number): RunView | null | undefined {
  return useLiveQuery(async () => {
    const run = await activeRun(appDb, day)
    const moment = run && runMoment(run.startDay, day)
    if (!run || !moment) return null
    const score = await bossScore(appDb, run, true)
    const { from, to } = weekRange(run.startDay, moment.week)
    const size = comboSize((await appDb.settings.get('main'))?.trainingDays.length ?? RUN.comboSize)
    const workouts = await countWorkouts(appDb, run, day)
    return {
      run,
      workouts,
      moment,
      score,
      outcome: bossOutcome(score, run.startBest),
      canFinish: moment.phase === 'boss' && workouts >= RUN.minWorkouts && bossOutcome(await bossScore(appDb, run, false), run.startBest) !== 'none',
      combo: { ...comboState((await playedCards(appDb, from, to)).filter((id) => CARD_BY_ID[id]), size), size },
      pending: run.relicOffers.filter((o) => !o.picked).length + run.rewards.filter((x) => x.done == null).length,
    }
  }, [day])
}

export function usePastRuns(): RunRecord[] | undefined {
  return useLiveQuery(async () => (await appDb.runs.toArray()).filter((r) => r.endedDay != null && !r.abandoned && r.result).reverse(), [])
}

export function useBossCandidates(today: number): BossCandidate[] | undefined {
  return useLiveQuery(() => bossCandidates(appDb, today), [today])
}
