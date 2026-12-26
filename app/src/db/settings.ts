import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { levelFromXp } from '../game/level'
import { rewardState, type RewardState } from '../game/rewards'
import { dayNumber } from '../lib/date'
import { db } from './db'
import { convertOpenSpins } from './engagement'
import { syncCustomExercises } from './library'
import { backfillXp, ensurePlanHistory, unlockAchievements } from './progress'
import { openMine, retireRuns } from './mine'
import { DEFAULT_SETTINGS } from './settings-defaults'
import type { Profile, Settings } from './types'

export { DEFAULT_SETTINGS }

/** Beim App-Start: fehlende Datensätze anlegen, nichts überschreiben. */
export async function ensureDefaults(): Promise<void> {
  await db.transaction('rw', db.settings, db.profile, async () => {
    if (!(await db.settings.get('main'))) await db.settings.put(DEFAULT_SETTINGS)
    if (!(await db.profile.get('main'))) {
      await db.profile.put({ id: 'main', xp: 0, createdAt: Date.now() })
    }
  })
  await syncCustomExercises(db)
  await ensurePlanHistory(db)
  await backfillXp(db)
  await retireRuns(db, dayNumber(Date.now()))
  await openMine(db)
  await convertOpenSpins(db) // Das Glücksrad gibt es nicht mehr: offene Drehs werden Kisten
  // Abzeichen für schon vorhandene Daten still nachtragen (ohne Feier)
  if ((await db.workouts.count()) > 0) await unlockAchievements(db, Date.now())
}

/** Settings immer mit Defaults mischen, damit neue Felder später nie fehlen. */
export function useSettings(): Settings | undefined {
  const row = useLiveQuery(() => db.settings.get('main'), [])
  return useMemo(() => (row ? { ...DEFAULT_SETTINGS, ...row } : undefined), [row])
}

export function useProfile(): Profile | undefined {
  return useLiveQuery(() => db.profile.get('main'), [])
}

/** Wahl von Farbthema, Titel, Emblem und Konfetti (reine Anzeige, ändert keinen Fortschritt). */
export async function updateLook(patch: Pick<Profile, 'theme' | 'world' | 'title' | 'emblem' | 'effect'>): Promise<void> {
  await db.profile.update('main', patch)
}

/** Merkt sich den zuletzt angesehenen Rückblick (blendet den Hinweis auf dem Dashboard aus). */
export async function markReviewSeen(kind: 'week' | 'month', start: number): Promise<void> {
  const p = await db.profile.get('main')
  const key = kind === 'week' ? 'seenWeek' : 'seenMonth'
  if (p && (p[key] ?? 0) < start) await db.profile.update('main', { [key]: start } as Partial<Profile>)
}

const EMPTY: ReadonlySet<string> = new Set()

/** Alles, was für Belohnungen zählt: Rang, Prestige, Abzeichen und Sammelstücke. */
export function useRewardState(profile: Profile | undefined): RewardState {
  const row = useLiveQuery(async () => ({
    achievements: new Set((await db.achievements.toArray()).map((a) => a.id)),
    items: new Set((await db.unlocks.toArray()).map((x) => x.item)),
  }), [])
  const xp = profile?.xp ?? 0
  const prestige = profile?.prestige
  return useMemo(
    () => rewardState(levelFromXp(xp).level, row?.achievements ?? EMPTY, row?.items ?? EMPTY, prestige),
    [row, xp, prestige],
  )
}

/** Ändert nur Einstellungen. Level, XP, Streak etc. bleiben unberührt. */
export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  await db.transaction('rw', db.settings, db.planHistory, async () => {
    await db.settings.update('main', patch)
    // Neue Trainingstage gelten ab heute, die Vergangenheit bleibt bewertet wie geplant.
    if (patch.trainingDays) await db.planHistory.put({ day: dayNumber(Date.now()), trainingDays: patch.trainingDays })
  })
}
