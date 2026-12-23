import { useLiveQuery } from 'dexie-react-hooks'
import { DRAFT } from '../config/draft'
import { drawOffer } from '../game/draft'
import type { AppDB } from './db'
import { db as appDb } from './db'
import type { DraftState } from './types'

/** Legt das Kartenangebot einmal fest. Wiederholte Aufrufe liefern dasselbe Angebot. */
export async function ensureDraft(db: AppDB, workoutId: number, rnd: () => number = Math.random): Promise<DraftState | null> {
  return db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.get(workoutId)
    if (!w) return null
    if (w.draft) return w.draft
    const before = (await db.workouts.where('startedAt').below(w.startedAt).reverse().sortBy('startedAt')).slice(0, DRAFT.avoidRecent)
    const recent = before.flatMap((x) => (x.draft?.picked ? [x.draft.picked] : []))
    const draft: DraftState = { offer: drawOffer(rnd, recent) }
    await db.workouts.update(workoutId, { draft })
    return draft
  })
}

/** Wählt eine Karte aus dem Angebot. Ein fremde Karte wird nicht angenommen. */
export async function pickCard(db: AppDB, workoutId: number, cardId: string): Promise<boolean> {
  return db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.get(workoutId)
    if (!w?.draft || w.draft.picked || w.draft.skipped || !w.draft.offer.includes(cardId)) return false
    await db.workouts.update(workoutId, { draft: { ...w.draft, picked: cardId } })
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
