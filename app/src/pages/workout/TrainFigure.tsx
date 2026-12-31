import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Figure } from '../../db/types'
import type { BodyMap } from '../../game/bodyMap'
import { BodyPicture } from '../../ui/BodyPicture'
import { arriveFigure, isArriving } from '../../ui/glide'

const FADE_MS = 500

/** Kleine Figur neben dem Übungsnamen. Kommt von „Heute“ hereingeglitten und zeigt dann die Muskeln der Übung. */
export function TrainFigure({ day, map, figure, reduce }: { day: BodyMap; map: BodyMap; figure?: Figure; reduce: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [first] = useState(() => !reduce && isArriving())
  /** Zuletzt gezeigte Bilder, das neueste liegt oben und blendet über das alte */
  const [stack, setStack] = useState(() => [{ n: 0, map: first ? day : map }])
  const key = JSON.stringify(map)

  useLayoutEffect(() => arriveFigure(ref.current, reduce), [reduce])

  useEffect(() => {
    const next = JSON.parse(key) as BodyMap
    const t = setTimeout(() => setStack((s) => {
      const top = s[s.length - 1]
      return JSON.stringify(top.map) === key ? s : [top, { n: top.n + 1, map: next }]
    }), first && stack[stack.length - 1].n === 0 ? 420 : 0)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // Das alte Bild erst weg, wenn das neue ganz da ist
  useEffect(() => {
    if (stack.length < 2) return
    const t = setTimeout(() => setStack((s) => s.slice(-1)), FADE_MS + 250)
    return () => clearTimeout(t)
  }, [stack])

  return (
    <div className="tr-fig" ref={ref} aria-hidden="true">
      {stack.map((x, i) => <div key={x.n} className={i < stack.length - 1 ? 'old' : ''}><BodyPicture map={x.map} figure={figure} width={460} /></div>)}
    </div>
  )
}
