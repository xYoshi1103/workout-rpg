import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import type { PhotoRecord } from './types'

/** Alle Körperfotos, die ältesten zuerst. Sie liegen nur in der Datenbank auf diesem Gerät. */
export const usePhotos = (): PhotoRecord[] | undefined =>
  useLiveQuery(async () => (await db.photos.toArray()).sort((a, b) => a.takenAt - b.takenAt), [])

export const addPhoto = (p: Omit<PhotoRecord, 'id'>) => db.photos.add(p)
export const deletePhoto = (id: number) => db.photos.delete(id)
