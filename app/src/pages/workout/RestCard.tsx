import { useEffect, useRef, useState } from 'react'
import { formatClock } from '../../lib/format'
import { buzz } from '../../lib/haptics'
import { mineSound, warm } from '../../lib/mineSound'

export interface RestState {
  endsAt: number
  total: number
  /** Grund der empfohlenen Länge */
  note?: string
}

/** Pausentimer. Rechnet mit Zeitstempeln, bleibt also auch bei gedrosseltem Tab korrekt. */
export function RestCard(props: {
  rest: RestState | null
  onSkip: () => void
  onAdd: () => void
  haptics: boolean
  sound: boolean
}) {
  const { rest, haptics, sound } = props
  const [now, setNow] = useState(() => Date.now())
  const doneFor = useRef<number | null>(null)

  useEffect(() => {
    if (!rest) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [rest])

  const remaining = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0
  const finished = !!rest && remaining === 0

  // Während der Pause vorbereiten, dann kommt der Ton pünktlich
  const running = !!rest
  useEffect(() => {
    if (running) warm(sound, ['rest'])
  }, [running, sound])

  useEffect(() => {
    if (finished && rest && doneFor.current !== rest.endsAt) {
      doneFor.current = rest.endsAt
      buzz(haptics, [180, 90, 180])
      mineSound(sound, 'rest')
    }
  }, [finished, rest, haptics, sound])

  const active = !!rest && !finished
  if (!active) return finished ? <div className="rest-line" role="status"><strong>Pause vorbei, weiter geht{'\u2019'}s</strong></div> : null
  return (
    <div className="rest-line" title={rest?.note}>
      <span className="muted">Pause</span>
      <b>{formatClock(remaining)}</b>
      <div className="bar"><div style={{ width: `${rest ? Math.min(100, (remaining / rest.total) * 100) : 0}%` }} /></div>
      <button type="button" onClick={props.onAdd}>+15 s</button>
      <button type="button" aria-label="Pause überspringen" onClick={props.onSkip}>Los</button>
    </div>
  )
}
