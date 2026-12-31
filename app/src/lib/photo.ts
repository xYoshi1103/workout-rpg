import type { Figure, PhotoRecord, Pose } from '../db/types'

/** Alle Fotos haben dasselbe Hochformat, damit sie genau übereinander passen. */
export const PHOTO_RATIO = 3 / 4
const MAX_HEIGHT = 1920

/** Größter Ausschnitt im Hochformat 3:4 aus der Mitte, mit `zoom` entsprechend kleiner */
export function centerCrop(w: number, h: number, zoom = 1): { x: number; y: number; w: number; h: number } {
  const cw = Math.min(w, h * PHOTO_RATIO) / zoom, ch = cw / PHOTO_RATIO
  return { x: (w - cw) / 2, y: (h - ch) / 2, w: cw, h: ch }
}

/** Schneidet aus Kamerabild oder Datei das Foto. Neu gespeichert, also ohne Standort und andere Angaben aus der Datei. */
export async function toPhoto(src: CanvasImageSource, w: number, h: number, zoom = 1): Promise<Blob> {
  const c = centerCrop(w, h, zoom)
  const canvas = document.createElement('canvas')
  canvas.height = Math.min(MAX_HEIGHT, Math.round(c.h))
  canvas.width = Math.round(canvas.height * PHOTO_RATIO)
  canvas.getContext('2d')!.drawImage(src, c.x, c.y, c.w, c.h, 0, 0, canvas.width, canvas.height)
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('Das Foto konnte nicht gespeichert werden.'))), 'image/jpeg', 0.92))
}

export async function fileToPhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return await toPhoto(img, img.naturalWidth, img.naturalHeight)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Teilen-Menü des Handys (dort geht „Bild sichern“), sonst als Datei herunterladen. */
export async function savePhoto(blob: Blob, name: string): Promise<void> {
  const file = new File([blob], name, { type: blob.type })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] })
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const POSE_LABEL = { front: 'Vorne', side: 'Seite', back: 'Hinten', legs: 'Beine' } as const
export const POSES = ['front', 'side', 'back', 'legs'] as const

/** Umriss für die Kamera, passend zur gewählten Figur */
export const outlineUrl = (figure: Figure | undefined, pose: Pose) =>
  `${import.meta.env.BASE_URL}koerper/${figure ?? 'm'}-${pose}.${pose === 'side' ? 'svg' : 'webp'}`

/** Vorschlag für ein weiteres Foto: nur wenn heute schon eins entstanden ist. Pflicht ist keine Ansicht. */
export function nextPose(photos: Pick<PhotoRecord, 'pose' | 'takenAt'>[], now = Date.now()): Pose | undefined {
  const day = new Date(now).toDateString()
  const today = photos.filter((p) => new Date(p.takenAt).toDateString() === day)
  return today.length ? POSES.find((pose) => !today.some((p) => p.pose === pose)) : undefined
}
