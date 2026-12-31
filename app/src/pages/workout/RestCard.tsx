import { useEffect, useRef, useState } from 'react'
import { formatClock } from '../../lib/format'
import { buzz } from '../../lib/haptics'
import { mineSound, warm } from '../../lib/mineSound'

export interface RestState {
  endsAt: number
  total: number
}

/** Pausentimer. Rechnet mit Zeitstempeln, bleibt also auch bei gedrosseltem Tab korrekt. */
export function RestCard({ rest, next, onSkip, onAdd, haptics, sound }: {
  rest: RestState
  /** Was nach der Pause dran ist */
  next: string
  onSkip: () => void
  onAdd: () => void
  haptics: boolean
  sound: boolean
}) {
  const [now, setNow] = useState(() => Date.now())
  const doneFor = useRef<number | null>(null)
  const remaining = Math.max(0, Math.ceil((rest.endsAt - now) / 1000))
  const finished = remaining === 0

  useEffect(() => {
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [rest])

  // Während der Pause vorbereiten, dann kommt der Ton pünktlich
  useEffect(() => warm(sound, ['rest']), [sound])

  useEffect(() => {
    if (!finished || doneFor.current === rest.endsAt) return
    doneFor.current = rest.endsAt
    // Beim Zurückkommen in die App nicht nachträglich klingeln
    if (Date.now() - rest.endsAt > 5000) return
    buzz(haptics, [180, 90, 180])
    mineSound(sound, 'rest')
  }, [finished, rest, haptics, sound])

  return (
    <div className={`rest-card ${finished ? 'over' : ''}`} role={finished ? 'status' : 'timer'}>
      <strong className="num">{finished ? 'Los!' : formatClock(remaining)}</strong>
      <p>{finished ? next : <>Pause<small>{next}</small></>}</p>
      {!finished && <button type="button" className="rest-add" aria-label="15 Sekunden länger" onClick={onAdd}>+15</button>}
      {!finished && <button type="button" onClick={onSkip}>Weiter</button>}
      {!finished && <i style={{ transform: `scaleX(${Math.min(1, remaining / rest.total)})` }} />}
    </div>
  )
}
