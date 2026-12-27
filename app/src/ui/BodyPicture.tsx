import { useEffect, useRef, useState } from 'react'
import type { Figure } from '../db/types'
import { bodyView, type BodyMap } from '../game/bodyMap'
import { WORLD_CHANGED, drawBody, readyBody } from './bodyImage'

/** Gemalte Figur mit leuchtenden Muskeln. `width` ist die Breite in echten Bildpunkten. */
export function BodyPicture({ map, figure = 'm', width = 753, className = '' }: { map: BodyMap; figure?: Figure; width?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [shown, setShown] = useState(() => !!readyBody(figure, map, width))
  const [world, setWorld] = useState(0)
  const key = JSON.stringify([figure, map, width])

  useEffect(() => {
    const redraw = () => setWorld((n) => n + 1)
    window.addEventListener(WORLD_CHANGED, redraw)
    return () => window.removeEventListener(WORLD_CHANGED, redraw)
  }, [])

  useEffect(() => {
    let gone = false
    const [f, m, w] = JSON.parse(key) as [Figure, BodyMap, number]
    drawBody(f, m, w).then((pic) => {
      const cv = ref.current
      if (gone || !cv) return
      cv.width = pic.width
      cv.height = pic.height
      cv.getContext('2d')?.drawImage(pic, 0, 0)
      setShown(true)
    }).catch(() => { /* Bild fehlt: die Seite funktioniert auch ohne */ })
    return () => { gone = true }
  }, [key, world])

  return <canvas ref={ref} width={1} height={1} className={`body-pic ${bodyView(map)} ${shown ? 'in' : ''} ${className}`} aria-hidden="true" />
}
