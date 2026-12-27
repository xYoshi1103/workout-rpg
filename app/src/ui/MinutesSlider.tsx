import { SETPLAN } from '../config/muscles'

/** Minuten nach links und rechts schieben. Mit `open` steht ganz rechts „offen“ (kein festes Ende). */
export function MinutesSlider({ label, value, onChange, min = SETPLAN.cardioMin, open = false, big = true }: {
  label: string
  value: number
  onChange: (v: number) => void
  min?: number
  open?: boolean
  /** Ohne große Zahl, wenn sie schon darüber steht */
  big?: boolean
}) {
  const max = open ? SETPLAN.cardioOpen : SETPLAN.cardioMax
  const isOpen = open && value >= SETPLAN.cardioOpen
  return (
    <div className="minutes">
      {big && <div className="minutes-value num">{isOpen ? 'offen' : <>{value}<small> min</small></>}</div>}
      <input
        type="range"
        min={min}
        max={max}
        step={5}
        value={Math.min(max, Math.max(min, value))}
        aria-label={label}
        aria-valuetext={isOpen ? 'offen, ohne festes Ende' : `${value} Minuten`}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="minutes-ends muted"><span>{min} min</span><span>{open ? 'offen' : `${max} min`}</span></div>
    </div>
  )
}
