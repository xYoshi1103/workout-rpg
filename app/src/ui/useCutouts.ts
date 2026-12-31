import { useEffect, useState } from 'react'
import { setPhotoMasks } from '../db/photos'
import type { PhotoRecord } from '../db/types'
import type { Cutter } from '../lib/cutout'

/** Schneidet die gezeigten Fotos aus, solange `on` gilt. Fertige Masken merkt sich die Datenbank. */
export function useCutouts(photos: PhotoRecord[], on: boolean): { busy: boolean; failed: boolean; retry: () => void } {
  const [failed, setFailed] = useState(false)
  const [round, setRound] = useState(0)
  const open = photos.filter((p) => p.mask === undefined)
  const ids = open.map((p) => p.id).join()
  useEffect(() => {
    if (!on || !ids) return
    let stop = false
    let cutter: Cutter | undefined
    setFailed(false)
    void (async () => {
      try {
        cutter = await (await import('../lib/cutout')).openCutter()
        const done: Array<{ id: number; mask: Blob | null }> = []
        for (const p of open) {
          if (stop) break
          done.push({ id: p.id!, mask: await cutter.mask(p.image) })
        }
        await setPhotoMasks(done)
      } catch {
        if (!stop) setFailed(true)
      } finally {
        cutter?.close()
      }
    })()
    return () => { stop = true }
    // `open` hängt nur an den Kennungen: sonst startet jede Datenbank-Änderung neu
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [on, ids, round])
  return { busy: on && !!ids && !failed, failed: on && !!ids && failed, retry: () => setRound((r) => r + 1) }
}

/** Sucht den Umriss für ein Foto, das noch nicht gespeichert ist */
export function useMask(photo: Blob | null, on: boolean): { mask: Blob | null | undefined; busy: boolean; failed: boolean } {
  const [found, setFound] = useState<{ photo: Blob; mask?: Blob | null } | null>(null)
  const mine = found?.photo === photo ? found : null
  const open = on && !!photo && !mine
  useEffect(() => {
    if (!open || !photo) return
    let stop = false
    void (async () => {
      let cutter: Cutter | undefined
      try {
        cutter = await (await import('../lib/cutout')).openCutter()
        const mask = stop ? undefined : await cutter.mask(photo)
        if (!stop) setFound({ photo, mask })
      } catch {
        if (!stop) setFound({ photo })
      } finally {
        cutter?.close()
      }
    })()
    return () => { stop = true }
  }, [open, photo])
  return { mask: mine?.mask, busy: open, failed: on && !!mine && mine.mask === undefined }
}
