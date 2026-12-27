import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { Settings } from '../db/types'
import { buzz } from '../lib/haptics'
import { mineSound, warm } from '../lib/mineSound'
import { playGoal } from './goalCanvas'
import { OreIcon } from './mine/OreIcon'

export interface GoalHitData {
  id: number
  exercise: string
  /** Der geschaffte Satz, zum Beispiel „62,5 kg × 8“ */
  value: string
  note: string
  /** Frühere Einheiten und heute, älteste zuerst */
  steps: { text: string; day: string }[]
  /** Erz-ID für das Bonus-Bild, fehlt bei Mehrtraining */
  ore?: string
  bonus: number
}

export function TargetIcon({ size = 20 }: { size?: number }) {
  return (
    <svg className="target-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" /><circle cx="12" cy="12" r="5.2" /><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
    </svg>
  )
}

/** Kurzer Jubel für ein geschafftes Ziel. Ein Tipp irgendwohin geht weiter. */
export function GoalHit({ data, settings: s, onClose }: { data: GoalHitData; settings: Settings; onClose: () => void }) {
  const reduce = s.reduceMotion
  const canvas = useRef<HTMLCanvasElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    warm(s.sound, ['goal'])
    return playGoal(canvas.current!, {
      still: reduce,
      space: () => text.current!.offsetTop,
      onShoot: () => mineSound(s.sound, 'goal'),
      onHit: () => {
        setReady(true)
        buzz(s.haptics, [40, 40, 90])
      },
    }, () => { setReady(true); setFailed(true) })
    // Läuft genau einmal pro Einblendung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <motion.div className={`crystal goal-hit ${ready ? 'ready' : ''} ${reduce ? 'still' : ''}`} role="dialog" aria-modal="true" aria-label="Ziel geschafft" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="crystal-space">{failed && <span className="goal-hit-icon"><TargetIcon size={120} /></span>}</div>
      <div className="crystal-text" ref={text}>
        <div className="goal-title">Ziel geschafft</div>
        <h2 className="num">{data.value}</h2>
        <p>{data.exercise}: {data.note}</p>
        {data.ore && <div className="goal-bonus"><OreIcon id={data.ore} size={34} glow={false} /><span><b className="num">+{Math.round(data.bonus * 100)} % Erz</b> für diesen Satz</span></div>}
        {data.steps.length > 1 && (
          <div className="goal-trail" aria-label="Dein Weg">
            {data.steps.map((x, i) => <span key={i} className={i === data.steps.length - 1 ? 'now' : ''}><b className="num">{x.text}</b><small>{x.day}</small></span>)}
          </div>
        )}
        <button className="btn-primary" autoFocus onClick={onClose}>Weiter</button>
      </div>
    </motion.div>
  )
}
