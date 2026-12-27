import { motion } from 'framer-motion'
import { useEffect } from 'react'
import type { Settings } from '../db/types'
import { buzz } from '../lib/haptics'
import { playSound } from '../lib/sound'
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

const SPARKS = Array.from({ length: 16 }, (_, i) => ({ a: (i / 16) * Math.PI * 2 + 0.2, d: 96 + ((i * 37) % 48), w: 4 + ((i * 5) % 6) }))

/** Kurzer Jubel für ein geschafftes Ziel. Ein Tipp irgendwohin geht weiter. */
export function GoalHit({ data, settings: s, onClose }: { data: GoalHitData; settings: Settings; onClose: () => void }) {
  const reduce = s.reduceMotion
  useEffect(() => {
    playSound(s.sound, 'level')
    buzz(s.haptics, [40, 40, 90])
    // Läuft genau einmal pro Einblendung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const pop = (delay: number) => (reduce ? {} : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.3 } })
  return (
    <motion.div className="celebrate goal-hit" role="dialog" aria-modal="true" aria-label="Ziel geschafft" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="celebrate-inner">
        <div className="goal-burst">
          <span className="goal-rays" aria-hidden="true" />
          {!reduce && SPARKS.map((p, i) => (
            <motion.i key={i} style={{ width: p.w, height: p.w }} initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: Math.cos(p.a) * p.d, y: Math.sin(p.a) * p.d, opacity: [0, 1, 1, 0], rotate: 200 }} transition={{ delay: 0.18, duration: 1.1, ease: 'easeOut' }} />
          ))}
          <motion.span className="goal-medal" initial={reduce ? false : { scale: 0, rotate: -50 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 13 }}>
            <TargetIcon size={74} />
          </motion.span>
        </div>
        <motion.h2 {...pop(0.2)}>Ziel geschafft!</motion.h2>
        <motion.div className="goal-value num" {...pop(0.28)}>{data.value}</motion.div>
        <motion.div className="celebrate-sub" {...pop(0.34)}>{data.exercise}: {data.note}</motion.div>
        {data.ore && (
          <motion.div className="goal-bonus" {...pop(0.45)}>
            <OreIcon id={data.ore} size={54} />
            <span><strong className="num">+{Math.round(data.bonus * 100)} % Erz</strong><small>für diesen Satz</small></span>
          </motion.div>
        )}
        {data.steps.length > 1 && (
          <motion.div className="goal-trail" aria-label="Dein Weg" {...pop(0.55)}>
            {data.steps.map((x, i) => <span key={i} className={i === data.steps.length - 1 ? 'now' : ''}><b className="num">{x.text}</b><small>{x.day}</small></span>)}
          </motion.div>
        )}
      </div>
      <div className="footer-actions celebrate-foot"><button className="btn-primary" autoFocus onClick={onClose}>Weiter</button></div>
    </motion.div>
  )
}
