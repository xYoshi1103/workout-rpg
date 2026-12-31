import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Exercise } from '../config/exercises'
import { db } from '../db/db'
import { deleteCustomExercise } from '../db/library'
import { useExerciseHistory } from '../db/workouts'
import { Sheet } from './Sheet'

/** Eine Übung aus der Liste: Art, Weg zum Verlauf, eigene ändern oder löschen */
export function ExerciseDetail({ ex, onClose, onEdit }: { ex: Exercise; onClose: () => void; onEdit?: () => void }) {
  const nav = useNavigate()
  const history = useExerciseHistory(ex.id)
  const [msg, setMsg] = useState<string | null>(null)
  const typeText = ex.type === 'compound' ? 'Grundübung' : ex.type === 'isolation' ? 'Isolation' : ex.type === 'run' ? 'Ausdauer' : ex.timed ? 'Haltezeit' : 'Core'
  return (
    <Sheet open title={ex.name} onClose={onClose}>
      <div className="muted">{ex.group}, {typeText}</div>
      {history && (history.some((x) => !x.warmup)
        ? <button className="btn-primary" onClick={() => nav(`/uebung/${ex.id}`)}>Verlauf ansehen</button>
        : <div className="muted">Du hast diese Übung noch nicht trainiert.</div>)}
      {msg && <div role="alert" className="error-text">{msg}</div>}
      {ex.custom && (
        <div className="two-btns">
          <button className="btn-ghost" onClick={onEdit}>Bearbeiten</button>
          <button
            className="btn-ghost"
            onClick={async () => {
              const r = await deleteCustomExercise(db, ex.id)
              if (r === 'in-use') setMsg('Diese Übung hat Verlauf oder steht in einem Plan und kann nicht gelöscht werden. Nimm sie aus den Plänen, um sie auszublenden.')
              else onClose()
            }}
          >
            Löschen
          </button>
        </div>
      )}
    </Sheet>
  )
}
