import type { ReactNode } from 'react'

interface Option<T extends string> {
  value: T
  label: string
  hint?: string
}

export function Choice<T extends string>(props: {
  label: string
  value: T
  options: Option<T>[]
  onChange: (v: T) => void
  cols?: 1 | 2 | 3
}) {
  const { label, value, options, onChange, cols = 1 } = props
  return (
    <div className={`choices ${cols === 2 ? 'cols-2' : cols === 3 ? 'cols-3' : ''}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className="choice"
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.hint && <small>{o.hint}</small>}
        </button>
      ))}
    </div>
  )
}

export function Toggle(props: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="row-item">
      <div>
        <div style={{ fontWeight: 600 }}>{props.label}</div>
        {props.hint && <div className="muted" style={{ fontSize: 13 }}>{props.hint}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={props.checked}
        aria-label={props.label}
        className="toggle"
        onClick={() => props.onChange(!props.checked)}
      />
    </div>
  )
}

export function Stepper(props: {
  label: string
  value: number
  step: number
  min: number
  max: number
  format: (v: number) => string
  onChange: (v: number) => void
}) {
  const { value, step, min, max } = props
  return (
    <div className="row-item">
      <div style={{ fontWeight: 600 }}>{props.label}</div>
      <div className="stepper">
        <button type="button" aria-label={`${props.label} verringern`} disabled={value <= min} onClick={() => props.onChange(Math.max(min, value - step))}>
          −
        </button>
        <span className="num" aria-live="polite">{props.format(value)}</span>
        <button type="button" aria-label={`${props.label} erhöhen`} disabled={value >= max} onClick={() => props.onChange(Math.min(max, value + step))}>
          +
        </button>
      </div>
    </div>
  )
}

export function Section(props: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="section">
      <div className="section-title">
        <h2>{props.title}</h2>
        {props.hint && <span className="muted" style={{ fontSize: 14 }}>{props.hint}</span>}
      </div>
      {props.children}
    </section>
  )
}
