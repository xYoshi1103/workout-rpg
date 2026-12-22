import { useEffect, useRef, useState } from 'react'
import { buzz } from '../../lib/haptics'
import { playSound } from '../../lib/sound'
import { Ring } from '../../ui/Ring'

export interface RestState {
  endsAt: number
  total: number
  /** Grund der empfohlenen Länge */
  note?: string
}

/** Rest-Timer-Ring. Rechnet mit Zeitstempeln, bleibt also auch bei gedrosseltem Tab korrekt. */
export function RestCard(props: {
  rest: RestState | null
  onSkip: () => void
  onAdd: () => void
  haptics: boolean
  sound: boolean
  oneRm?: string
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

  useEffect(() => {
    if (finished && rest && doneFor.current !== rest.endsAt) {
      doneFor.current = rest.endsAt
      buzz(haptics, [180, 90, 180])
      playSound(sound, 'rest')
    }
  }, [finished, rest, haptics, sound])

  const active = !!rest && !finished
  return (
    <div className="card rest-card">
      <Ring progress={rest ? remaining / rest.total : 0} size={84} stroke={9} color="var(--cyan)" fontSize={26}>
        {active ? remaining : finished ? '✓' : '–'}
      </Ring>
      <div className="rest-info">
        <div className="eyebrow">{active ? 'Pause' : finished ? 'Weiter geht\u2019s' : 'Bereit'}</div>
        {active && rest?.note && <div className="muted">Empfohlen: {rest.note}</div>}
        {props.oneRm && <div className="muted">Geschätztes 1RM: {props.oneRm}</div>}
        {active && (
          <div className="rest-actions">
            <button type="button" className="btn-ghost small" onClick={props.onAdd}>+15 s</button>
            <button type="button" className="btn-ghost small" onClick={props.onSkip}>Überspringen</button>
          </div>
        )}
      </div>
    </div>
  )
}
