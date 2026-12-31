import { useCallback } from 'react'
import { shareImage, type ShareContent } from './shareImage'
import { Sheet } from './Sheet'
import { useShareImage } from './useShareImage'

/** Vorschau des Workout-Bildes mit Speichern und Teilen. */
export function ShareSheet({ content, onClose }: { content: ShareContent | null; onClose: () => void }) {
  const draw = useCallback(() => shareImage(content!), [content])
  const { url, failed, canShare, share, save } = useShareImage(content && draw, 'workout.png')
  return (
    <Sheet open={!!content} title="Dein Training als Bild" onClose={onClose}>
      {url ? <img className="share-preview" src={url} alt="Zusammenfassung deines Trainings" /> : <p className="muted">{failed ? 'Das Bild konnte nicht gezeichnet werden.' : 'Das Bild wird gezeichnet …'}</p>}
      {canShare && <button className="btn-primary" onClick={share}>Teilen</button>}
      <button className={canShare ? 'btn-ghost' : 'btn-primary'} disabled={!url} onClick={save}>Speichern</button>
      <button className="btn-ghost" onClick={onClose}>Schließen</button>
    </Sheet>
  )
}
