import { useLiveQuery } from 'dexie-react-hooks'
import { CARD_BY_ID, DRAFT, unlockedCards } from '../config/draft'
import { inDeload } from '../game/deload'
import { drawOffer } from '../game/draft'
import { dayNumber } from '../lib/date'
import type { AppDB } from './db'
import { db as appDb } from './db'
import { activeRun, runsDone } from './run'
import type { DraftState, WorkoutRecord } from './types'

/** Woraus gezogen wird: das Deck des laufenden Runs, sonst alle freigeschalteten Karten. */
async function newOffer(db: AppDB, w: WorkoutRecord, rnd: () => number, avoid: readonly string[] = []): Promise<string[]> {
  const day = dayNumber(w.startedAt)
  const run = await activeRun(db, day)
  let pool = run ? run.deck.map((c) => CARD_BY_ID[c.id]).filter(Boolean) : unlockedCards(await runsDone(db))
  // In einer leichten Woche keine Karten, die mehr Anstrengung fordern
  if (inDeload((await db.profile.get('main'))?.deloads, day)) pool = pool.filter((c) => !c.hard)
  const before = (await db.workouts.where('startedAt').below(w.startedAt).reverse().sortBy('startedAt')).slice(0, DRAFT.avoidRecent)
  const recent = before.flatMap((x) => (x.draft?.picked ? [x.draft.picked] : []))
  // Beim Neuziehen zählt nur: andere Karten als eben. Sonst wäre ein kleines Deck sofort leer.
  return drawOffer(rnd, avoid.length ? avoid : recent, DRAFT.offer + (run?.relics.includes('fernglas') ? 1 : 0), pool)
}

/** Legt das Kartenangebot einmal fest. Wiederholte Aufrufe liefern dasselbe Angebot. */
export async function ensureDraft(db: AppDB, workoutId: number, rnd: () => number = Math.random): Promise<DraftState | null> {
  return db.transaction('rw', db.workouts, db.runs, db.profile, async () => {
    const w = await db.workouts.get(workoutId)
    if (!w) return null
    if (w.draft) return w.draft
    const draft: DraftState = { offer: await newOffer(db, w, rnd) }
    await db.workouts.update(workoutId, { draft })
    return draft
  })
}

/** Relikt Zweiter Blick: einmal je Workout neu ziehen. */
export async function redrawOffer(db: AppDB, workoutId: number, rnd: () => number = Math.random): Promise<boolean> {
  return db.transaction('rw', db.workouts, db.runs, db.profile, async () => {
    const w = await db.workouts.get(workoutId)
    if (!w?.draft || w.draft.picked || w.draft.skipped || w.draft.redrawn) return false
    if (!(await activeRun(db, dayNumber(w.startedAt)))?.relics.includes('zweiter-blick')) return false
    await db.workouts.update(workoutId, { draft: { ...w.draft, offer: await newOffer(db, w, rnd, w.draft.offer), redrawn: true } })
    return true
  })
}

/** Wählt eine Karte aus dem Angebot. Eine fremde Karte wird nicht angenommen. */
export async function pickCard(db: AppDB, workoutId: number, cardId: string): Promise<boolean> {
  return db.transaction('rw', db.workouts, db.runs, async () => {
    const w = await db.workouts.get(workoutId)
    if (!w?.draft || w.draft.picked || w.draft.skipped || !w.draft.offer.includes(cardId)) return false
    const plus = (await activeRun(db, dayNumber(w.startedAt)))?.deck.some((c) => c.id === cardId && c.plus)
    await db.workouts.update(workoutId, { draft: { ...w.draft, picked: cardId, points: plus ? 2 : 1 } })
    return true
  })
}

export async function skipDraft(db: AppDB, workoutId: number): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.get(workoutId)
    if (!w?.draft || w.draft.picked) return
    await db.workouts.update(workoutId, { draft: { ...w.draft, skipped: true } })
  })
}

/** Du bestätigst, dass du die Karte gespielt hast (oder nimmst es zurück). */
export async function setCardPlayed(db: AppDB, workoutId: number, played: boolean): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.get(workoutId)
    if (!w?.draft?.picked) return
    await db.workouts.update(workoutId, { draft: { ...w.draft, played } })
  })
}

/** Wie oft jede Karte gewählt und gespielt wurde. */
export function useCardStats(): Record<string, { picked: number; played: number }> | undefined {
  return useLiveQuery(async () => {
    const out: Record<string, { picked: number; played: number }> = {}
    for (const w of await appDb.workouts.toArray()) {
      const id = w.draft?.picked
      if (!id) continue
      const e = (out[id] ??= { picked: 0, played: 0 })
      e.picked++
      if (w.draft?.played) e.played++
    }
    return out
  }, [])
}
