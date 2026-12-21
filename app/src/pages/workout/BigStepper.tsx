import { buzz } from '../../lib/haptics'

/** Riesiger Wert mit grossen -/+ Buttons (Workout-Modus). */
export function BigStepper(props: {
  label: string
  value: string
  unit?: string
  onMinus: () => void
  onPlus: () => void
  haptics: boolean
  big?: boolean
}) {
  const tap = (fn: () => void) => () => {
    buzz(props.haptics, 8)
    fn()
  }
  return (
    <div className="card big-stepper">
      <div className="eyebrow" style={{ textAlign: 'center' }}>{props.label}</div>
      <div className="big-row">
        <button type="button" className="big-btn" aria-label={`${props.label} verringern`} onClick={tap(props.onMinus)}>
          −
        </button>
        <div className="big-value" aria-live="polite" aria-label={`${props.label}: ${props.value} ${props.unit ?? ''}`}>
          <span className="num" style={{ fontSize: props.big ? 56 : 44 }}>{props.value}</span>
          {props.unit && <span className="muted unit">{props.unit}</span>}
        </div>
        <button type="button" className="big-btn" aria-label={`${props.label} erhöhen`} onClick={tap(props.onPlus)}>
          +
        </button>
      </div>
    </div>
  )
}

