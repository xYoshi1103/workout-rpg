import { useEffect, useState } from 'react'
import { shareImage, type ShareContent } from './shareImage'
import { Sheet } from './Sheet'

/** Vorschau des Workout-Bildes mit Speichern und Teilen. */
export function ShareSheet({ content, onClose }: { content: ShareContent | null; onClose: () => void }) {
  const [image, setImage] = useState<{ file: File; url: string } | null>(null)

  useEffect(() => {
    if (!content) return
    let url = ''
    let gone = false
    void shareImage(content).then((blob) => {
      if (!blob || gone) return
      url = URL.createObjectURL(blob)
      setImage({ file: new File([blob], 'workout.png', { type: 'image/png' }), url })
    })
    return () => {
      gone = true
      setImage(null)
      if (url) URL.revokeObjectURL(url)
    }
  }, [content])

  const canShare = !!image && !!navigator.canShare?.({ files: [image.file] })
  const save = () => {
    if (!image) return
    const a = document.createElement('a')
    a.href = image.url
    a.download = image.file.name
    a.click()
  }

  return (
    <Sheet open={!!content} title="Dein Training als Bild" onClose={onClose}>
      {image ? <img className="share-preview" src={image.url} alt="Zusammenfassung deines Trainings" /> : <p className="muted">Das Bild wird gezeichnet …</p>}
      {canShare && <button className="btn-primary" onClick={() => void navigator.share({ files: [image!.file] }).catch(() => {})}>Teilen</button>}
      <button className={canShare ? 'btn-ghost' : 'btn-primary'} disabled={!image} onClick={save}>Speichern</button>
      <button className="btn-ghost" onClick={onClose}>Schließen</button>
    </Sheet>
  )
}
