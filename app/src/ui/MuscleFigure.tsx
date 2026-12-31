import { useEffect, useRef, useState } from 'react'
import type { MuscleId } from '../config/muscles'
import type { Figure } from '../db/types'
import { WORLD_CHANGED } from './bodyImage'
import { muscleAt, paintWhole, wholeBody, type BodySide, type WholeBody } from './bodyLayers'

type HeatMap = Partial<Record<MuscleId, number>>
const TURN_MS = 180

/** Ganze Figur, jeder Muskel so hell, wie er trainiert ist. Das Licht geht weich an. */
export function MuscleFigure({ heat, figure = 'm', side = 'front', selected = null, onPick, width = 602, reduce, className = '' }: {
  heat: HeatMap
  figure?: Figure
  side?: BodySide
  selected?: MuscleId | null
  onPick?: (id: MuscleId | null) => void
  width?: number
  reduce: boolean
  className?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const pic = useRef<WholeBody | null>(null)
  const now = useRef<HeatMap>({})
  const sel = useRef(selected)
  const [world, setWorld] = useState(0)
  const [ready, setReady] = useState(false)
  const [turning, setTurning] = useState(false)
  const paint = () => ref.current && pic.current && paintWhole(ref.current, pic.current, now.current, sel.current)

  useEffect(() => {
    const redraw = () => setWorld((n) => n + 1)
    window.addEventListener(WORLD_CHANGED, redraw)
    return () => window.removeEventListener(WORLD_CHANGED, redraw)
  }, [])

  useEffect(() => {
    let gone = false
    const turn = !!pic.current && !reduce
    if (turn) setTurning(true)
    Promise.all([wholeBody(figure, side, width), turn && new Promise((ok) => setTimeout(ok, TURN_MS))]).then(([p]) => {
      if (gone) return
      pic.current = p
      paint()
      setReady(true)
      setTurning(false)
    }).catch(() => { /* Bild fehlt: die Liste darunter reicht */ })
    return () => { gone = true }
  }, [figure, side, width, world, reduce])

  useEffect(() => {
    sel.current = selected
    paint()
  }, [selected])

  const key = JSON.stringify(heat)
  useEffect(() => {
    const goal = JSON.parse(key) as HeatMap
    if (!ready || reduce) {
      if (reduce) now.current = goal
      return void paint()
    }
    const from = { ...now.current }
    const t0 = performance.now()
    let raf = requestAnimationFrame(function step(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / 700)), e = 1 - (1 - k) ** 3
      const next: HeatMap = {}
      for (const id of Object.keys({ ...from, ...goal }) as MuscleId[]) next[id] = (from[id] ?? 0) + ((goal[id] ?? 0) - (from[id] ?? 0)) * e
      now.current = next
      paint()
      if (k < 1) raf = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(raf)
  }, [key, ready, reduce])

  return (
    <canvas
      ref={ref} width={3} height={5} aria-hidden="true"
      className={`mu-fig ${ready ? 'in' : ''} ${turning ? 'turn' : ''} ${className}`}
      onClick={onPick && ((e) => {
        const c = e.currentTarget, r = c.getBoundingClientRect()
        if (pic.current) onPick(muscleAt(pic.current, ((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height))
      })}
    />
  )
}
