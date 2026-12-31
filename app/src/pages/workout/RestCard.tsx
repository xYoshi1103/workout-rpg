import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { formatClock } from '../../lib/format'
import { buzz } from '../../lib/haptics'
import { mineSound, warm } from '../../lib/mineSound'

export interface RestState {
  endsAt: number
  total: number
}

/** Was nach der Pause kommt: Zeile darüber und groß darunter */
export interface RestNext {
  label: string
  value: string
  /** Für die kleine Karte, zwei kurze Zeilen */
  short: [string, string]
}

/** Ab hier wird die Uhr grün: Zeit, sich bereitzumachen */
const SOON_SEC = 10
/** Der Knopf „Weiter“ liegt genau da, wo eben „Satz geschafft“ war */
const GUARD_MS = 600

/** Pausentimer. Rechnet mit Zeitstempeln, bleibt also auch bei gedrosseltem Tab korrekt. */
export function RestCard({ rest, big, next, go, onSkip, onAdd, onBig, haptics, sound, reduce }: {
  rest: RestState
  /** Als ganze Seite statt als Karte */
  big: boolean
  next: RestNext
  /** Beschriftung, wenn die Pause um ist */
  go: string
  onSkip: () => void
  onAdd: () => void
  onBig: (big: boolean) => void
  haptics: boolean
  sound: boolean
  reduce: boolean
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
    <>
      <div className={`rest-card ${finished ? 'over' : ''}`} role={finished ? 'status' : 'timer'}>
        <button type="button" className="rest-open" aria-label={`Pause${finished ? ' vorbei' : `, noch ${formatClock(remaining)}`}. Große Uhr zeigen`} onClick={() => onBig(true)}>
          <strong className="num">{finished ? 'Los!' : formatClock(remaining)}</strong>
          <span>{next.short[0]}<small>{next.short[1]}</small></span>
        </button>
        {!finished && <button type="button" className="rest-add" aria-label="15 Sekunden länger" onClick={onAdd}>+15</button>}
        {!finished && <button type="button" onClick={onSkip}>Weiter</button>}
        {!finished && <i style={{ transform: `scaleX(${Math.min(1, remaining / rest.total)})` }} />}
      </div>
      {createPortal(
        <AnimatePresence>
          {big && <RestClock key="clock" left={Math.max(0, rest.endsAt - now)} total={rest.total} next={next} go={go} reduce={reduce} onSkip={onSkip} onAdd={onAdd} onSmall={() => onBig(false)} />}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}

/** Die Pause als ganze Seite, vom Boden aus lesbar. Die Farbe sinkt mit der Zeit. */
function RestClock({ left, total, next, go, reduce, onSkip, onAdd, onSmall }: {
  left: number
  total: number
  next: RestNext
  go: string
  reduce: boolean
  onSkip: () => void
  onAdd: () => void
  onSmall: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const openedAt = useRef(0)
  const sec = Math.ceil(left / 1000)
  const small = useRef(onSmall)
  useEffect(() => { small.current = onSmall })

  useEffect(() => {
    openedAt.current = Date.now()
    const before = document.activeElement
    box.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => e.key === 'Escape' && small.current()
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
      if (before instanceof HTMLElement) before.focus({ preventScroll: true })
    }
  }, [])
  /** Ein Doppeltipp auf „Satz geschafft“ soll die Pause nicht gleich überspringen */
  const guarded = (f: () => void) => () => { if (Date.now() - openedAt.current > GUARD_MS) f() }

  const closed = 'circle(0% at 50% 90%)', open = 'circle(130% at 50% 90%)'
  return (
    <motion.div
      ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Pause"
      className={`rest-big ${sec === 0 ? 'go' : sec <= SOON_SEC ? 'soon' : ''}`}
      initial={{ clipPath: closed }} animate={{ clipPath: open }} exit={{ clipPath: closed }}
      transition={{ duration: reduce ? 0 : 0.5, ease: [0.3, 0, 0.08, 1] }}
    >
      <div className="rest-level" style={{ transform: `scaleY(${Math.min(1, left / 1000 / total)})` }} />
      <div className="rest-in">
        <button type="button" className="rest-small" onClick={onSmall}>Kleiner</button>
        <div className={`rest-num num ${sec === 0 ? 'word' : sec < 60 ? 'sec-only' : ''}`} role="timer" aria-label={sec ? `Noch ${sec} Sekunden` : 'Pause vorbei'}>{sec === 0 ? 'Los!' : sec < 60 ? sec : formatClock(sec)}</div>
        <p className="rest-then">{next.label}<b lang="de" className={`num ${next.value.length > 14 ? 'long' : ''}`}>{next.value}</b></p>
        <div className="rest-btns">
          {sec > 0 && <button type="button" onClick={guarded(onAdd)}>+15 Sekunden</button>}
          <button type="button" onClick={guarded(onSkip)}>{sec ? 'Weiter' : go}</button>
        </div>
      </div>
    </motion.div>
  )
}
