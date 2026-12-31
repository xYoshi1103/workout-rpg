import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { PhotoRecord } from '../db/types'
import { PhotoImage } from './PhotoImage'

export const photoDay = (p: PhotoRecord) => new Date(p.takenAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })
export const photoLabel = (p: PhotoRecord) => (p.week ? `Woche ${p.week}` : photoDay(p))

/** Dauer der Fahrt am Anfang in ms */
const PLAY = 3200
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

/** Zwei Fotos übereinander. Der Regler zieht das linke über das rechte. `play`: Er fährt einmal von selbst. */
export function PhotoCompare({ left, right, cut, play = false }: { left: PhotoRecord; right: PhotoRecord; cut: boolean; play?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const [x, setX] = useState(play ? 100 : 50)
  /** Sobald du selbst ziehst, hört die Fahrt auf */
  const own = useRef(false)
  useEffect(() => {
    if (!play) return
    let raf = 0, start = 0
    const step = (now: number) => {
      start ||= now
      const t = Math.min(1, Math.max(0, now - start - 500) / PLAY)
      if (own.current) return
      // Erst ganz zum neuen Foto, dann zurück in die Mitte
      setX(t < 0.65 ? 100 - 96 * ease(t / 0.65) : 4 + 46 * ease((t - 0.65) / 0.35))
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [play])
  const move = (clientX: number) => {
    own.current = true
    const r = box.current!.getBoundingClientRect()
    setX(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)))
  }
  return (
    <div
      ref={box}
      className="cmp"
      style={{ '--x': `${x}%` } as CSSProperties}
      role="slider"
      tabIndex={0}
      aria-label={`Vergleich: links ${photoLabel(left)}, rechts ${photoLabel(right)}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(x)}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e.clientX) }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e.clientX) }}
      onKeyDown={(e) => {
        const d = e.key === 'ArrowLeft' ? -5 : e.key === 'ArrowRight' ? 5 : 0
        if (d) { e.preventDefault(); e.stopPropagation(); own.current = true; setX((v) => Math.min(100, Math.max(0, v + d))) }
      }}
    >
      <div className="cmp-clip right"><PhotoImage photo={right} cut={cut} alt={`${photoLabel(right)}, ${photoDay(right)}`} /></div>
      <div className="cmp-clip"><PhotoImage photo={left} cut={cut} alt={`${photoLabel(left)}, ${photoDay(left)}`} /></div>
      <span className="cmp-grip" aria-hidden="true" />
      <span className="cmp-tag left">{photoLabel(left)}{left.week && <small>{photoDay(left)}</small>}</span>
      <span className="cmp-tag right">{photoLabel(right)}{right.week && <small>{photoDay(right)}</small>}</span>
    </div>
  )
}
