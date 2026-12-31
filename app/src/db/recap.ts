import { useLiveQuery } from 'dexie-react-hooks'
import { openRecaps, recapKey, type RecapRef } from '../game/recap'
import { db } from './db'

/** Fertige Rückblicke, der neueste zuerst */
export const useRecaps = (): RecapRef[] | undefined => useLiveQuery(async () => openRecaps(await db.workouts.toArray()), [])

export const recapPath = (r: Pick<RecapRef, 'run' | 'kind'>) => `/rueckblick/${r.run}/${r.kind === 'half' ? 'halbzeit' : 'ende'}`

export async function markRecapSeen(r: Pick<RecapRef, 'run' | 'kind'>): Promise<void> {
  await db.transaction('rw', db.profile, async () => {
    const seen = (await db.profile.get('main'))?.recapSeen ?? []
    if (!seen.includes(recapKey(r))) await db.profile.update('main', { recapSeen: [...seen, recapKey(r)] })
  })
}
