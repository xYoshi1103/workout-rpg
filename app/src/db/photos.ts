import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import type { PhotoRecord } from './types'

/** Alle Körperfotos, die ältesten zuerst. Sie liegen nur in der Datenbank auf diesem Gerät. */
export const usePhotos = (): PhotoRecord[] | undefined =>
  useLiveQuery(async () => (await db.photos.toArray()).sort((a, b) => a.takenAt - b.takenAt), [])

export const addPhoto = (p: Omit<PhotoRecord, 'id'>) => db.photos.add(p)
/** Gefundene Umrisse zusammen speichern, damit die Seite nur einmal neu zeichnet */
export const setPhotoMasks = (list: Array<{ id: number; mask: Blob | null }>) =>
  db.transaction('rw', db.photos, async () => { for (const { id, mask } of list) await db.photos.update(id, { mask }) })
export const deletePhoto = (id: number) => db.photos.delete(id)
