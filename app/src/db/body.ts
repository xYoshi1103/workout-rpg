import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import type { BodyRecord } from './types'

/** Alle Körperwerte, die ältesten zuerst */
export const useBody = (): BodyRecord[] | undefined => useLiveQuery(() => db.body.orderBy('day').toArray(), [])

/** Ein Eintrag je Tag. Ohne beide Werte verschwindet er. `from`: der Tag wurde beim Bearbeiten geändert. */
export async function saveBody(r: BodyRecord, from?: number): Promise<void> {
  await db.transaction('rw', db.body, async () => {
    if (from !== undefined && from !== r.day) await db.body.delete(from)
    if (r.weightKg || r.waistCm) await db.body.put(r)
    else await db.body.delete(r.day)
  })
}
export const deleteBody = (day: number) => db.body.delete(day)
