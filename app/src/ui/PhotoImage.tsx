import { useEffect, useState } from 'react'
import type { PhotoRecord } from '../db/types'

export function useBlobUrl(blob: Blob | undefined): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

/** Bei jeder Datenbank-Änderung kommt derselbe Blob als neues Objekt: am Foto festhalten, damit nichts flackert. */
function useSteady(photo: PhotoRecord): PhotoRecord {
  const [kept, setKept] = useState(photo)
  const same = kept.id === photo.id && !kept.mask === !photo.mask
  if (!same) setKept(photo)
  return same ? kept : photo
}

/** `cut`: nur den Körper zeigen, wenn der Umriss schon gefunden ist */
export function PhotoImage({ photo, className = '', alt = '', cut = false }: { photo: PhotoRecord; className?: string; alt?: string; cut?: boolean }) {
  const p = useSteady(photo)
  const url = useBlobUrl(p.image)
  const mask = useBlobUrl(cut ? p.mask ?? undefined : undefined)
  const style = mask ? { maskImage: `url(${mask})`, WebkitMaskImage: `url(${mask})` } : undefined
  return url ? <img className={`photo ${mask ? 'cut' : ''} ${className}`} style={style} src={url} alt={alt} draggable={false} /> : null
}
