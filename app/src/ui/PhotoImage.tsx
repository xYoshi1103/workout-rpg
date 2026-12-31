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
function useSteady(photo: PhotoRecord): Blob {
  const [kept, setKept] = useState(photo)
  if (kept.id !== photo.id) setKept(photo)
  return kept.id === photo.id ? kept.image : photo.image
}

export function PhotoImage({ photo, className = '', alt = '' }: { photo: PhotoRecord; className?: string; alt?: string }) {
  const url = useBlobUrl(useSteady(photo))
  return url ? <img className={`photo ${className}`} src={url} alt={alt} draggable={false} /> : null
}
