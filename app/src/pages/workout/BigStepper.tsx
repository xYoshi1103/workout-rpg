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
      <div className="big-row">
        <button type="button" className="big-btn" aria-label={`${props.label} verringern`} onClick={tap(props.onMinus)}>
          −
        </button>
        <div className="big-value" aria-live="polite" aria-label={`${props.label}: ${props.value} ${props.unit ?? ''}`}>
          <span className="eyebrow">{props.label}</span>
          <span className="big-num">
            <span className="num" style={{ fontSize: props.big ? 48 : 40 }}>{props.value}</span>
            {props.unit && <span className="muted unit">{props.unit}</span>}
          </span>
        </div>
        <button type="button" className="big-btn" aria-label={`${props.label} erhöhen`} onClick={tap(props.onPlus)}>
          +
        </button>
      </div>
    </div>
  )
}

