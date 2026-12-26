import { buzz } from '../../lib/haptics'

/** Eine Spalte im Eingabefeld: großer Wert mit − und + darunter. */
export function BigStepper(props: {
  label: string
  value: string
  onMinus: () => void
  onPlus: () => void
  haptics: boolean
}) {
  const tap = (fn: () => void) => () => {
    buzz(props.haptics, 8)
    fn()
  }
  const n = props.value.length
  return (
    <div className="dial-col">
      <span className="muted">{props.label}</span>
      <div className={`dial-num ${n > 5 ? 'xlong' : n > 4 ? 'long' : ''}`} aria-live="polite" aria-label={`${props.label}: ${props.value}`}>{props.value}</div>
      <div className="dial-keys">
        <button type="button" aria-label={`${props.label} verringern`} onClick={tap(props.onMinus)}>−</button>
        <button type="button" aria-label={`${props.label} erhöhen`} onClick={tap(props.onPlus)}>+</button>
      </div>
    </div>
  )
}
