import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { getExercise } from '../config/exercises'
import type { Settings } from '../db/types'
import { useExerciseHistory } from '../db/workouts'
import { lifts } from '../game/lifts'
import { Icon } from '../ui/Icon'
import { LiftHistory } from '../ui/LiftHistory'

/** Verlauf einer Übung als eigene Seite */
export function LiftPage({ settings: s }: { settings: Settings }) {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const { key } = useLocation()
  const sets = useExerciseHistory(id)
  const name = getExercise(id).name
  if (!sets) return null
  const lift = lifts(sets)[0]
  return (
    <div className="app">
      <header className="tr-top lh-head">
        <button type="button" className="icon-plain" aria-label="Zurück" onClick={() => (key === 'default' ? nav('/fortschritt', { replace: true }) : nav(-1))}><Icon name="back" /></button>
        <h2 lang="de">{name}</h2>
        <span className="icon-plain" aria-hidden="true" />
      </header>
      {lift ? <LiftHistory lift={lift} name={name} settings={s} /> : <p className="muted" style={{ margin: 0 }}>Du hast diese Übung noch nicht trainiert.</p>}
    </div>
  )
}
