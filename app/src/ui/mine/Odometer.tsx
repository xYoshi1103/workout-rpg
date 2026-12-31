import { useImperativeHandle, useMemo, useRef, type Ref } from 'react'
import { moneyParts } from '../../game/money'

export interface OdometerHandle {
  /** `rolling` = mitten im Zählen: Walzen dürfen zwischen zwei Ziffern stehen. Sonst rasten alle ein. */
  set: (value: number, rolling?: boolean) => void
}

/** Stellen vor dem Komma, ohne Rundungsfehler rund um glatte Zehnerzahlen */
const digitsOf = (v: number) => String(Math.floor(Math.max(1, v))).length

const STRIP = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0']

/**
 * Mechanisches Zählwerk: jede Stelle ist eine Walze. Die Stellenzahl richtet sich nach `max`,
 * bis 12 Stellen wird ausgeschrieben, darüber mit Einheit und drei Nachkommastellen.
 * Bewegt wird direkt am Element (ohne React), damit es auf dem Handy flüssig bleibt.
 */
export function Odometer({ max, start, ref }: { max: number; start: number; ref?: Ref<OdometerHandle> }) {
  const cells = useRef<Array<HTMLSpanElement | null>>([])
  const seps = useRef<Array<HTMLSpanElement | null>>([])
  const { scale, unit, decimals, digits } = useMemo(() => {
    if (max < 1e12) return { scale: 1, unit: '', decimals: 0, digits: digitsOf(max) }
    let e = Math.floor(Math.log10(max) / 3)
    if (max / 1000 ** e >= 1000) e++
    const whole = digitsOf(max / 1000 ** e + 1e-9)
    return { scale: 1000 ** e / 1000, unit: moneyParts(1000 ** e).unit, decimals: 3, digits: whole + 3 }
  }, [max])

  const draw = (value: number, rolling = false) => {
    const v = Math.max(0, value / scale)
    const shown = Math.max(decimals + 1, digitsOf(v))
    for (let k = 0; k < digits; k++) {
      const el = cells.current[k]
      if (!el) continue
      // Eine Walze dreht erst weiter, wenn die Walze darunter von 9 auf 0 springt
      const low = v / 10 ** k
      const whole = Math.floor(low + 1e-9)
      const frac = k === 0 || !rolling ? 0 : Math.max(0, (low - whole) * 20 - 19)
      el.style.transform = `translate3d(0,${-((whole % 10) + frac) * (100 / STRIP.length)}%,0)`
      el.parentElement!.style.display = k < shown ? '' : 'none'
      const sep = seps.current[k]
      if (sep) sep.style.display = k < shown ? '' : 'none'
    }
  }
  useImperativeHandle(ref, () => ({ set: draw }))

  const columns = Array.from({ length: digits }, (_, i) => digits - 1 - i)
  const first = useRef(false)
  return (
    <span
      className="odo num"
      style={{ '--len': digits + unit.length * 0.55 } as React.CSSProperties}
      aria-hidden="true"
      ref={(el) => {
        if (el && !first.current) {
          first.current = true
          draw(start)
        }
      }}
    >
      {columns.map((k) => (
        <span key={k} style={{ display: 'contents' }}>
          <span className="odo-cell"><span className="odo-strip" ref={(el) => { cells.current[k] = el }}>{STRIP.map((d, i) => <i key={i}>{d}</i>)}</span></span>
          {k > 0 && k % 3 === 0 && <span className="odo-sep" ref={(el) => { seps.current[k] = el }}>{decimals === k ? ',' : '.'}</span>}
        </span>
      ))}
      {unit && <span className="odo-unit">{unit}</span>}
    </span>
  )
}
