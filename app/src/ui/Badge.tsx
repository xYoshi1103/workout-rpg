import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { RARITY_COLOR, RARITY_LABEL, type AchievementDef } from '../config/achievements'
import type { Settings } from '../db/types'
import { buzz } from '../lib/haptics'
import { mineSound, warm } from '../lib/mineSound'
import { badgeRank, playBadge } from './badgeCanvas'

const src = (id: string) => `${import.meta.env.BASE_URL}abzeichen/${id}.webp`

/**
 * Abzeichen als 3D-Bild. `share` unter 1: noch nicht geschafft, das Bild ist grau und füllt sich
 * von unten mit Farbe. `secret`: nur der schwarze Umriss.
 */
export function BadgeArt({ id, size, share = 1, secret = false }: { id: string; size: number; share?: number; secret?: boolean }) {
  return (
    <span className="badge-art" style={{ width: size, height: size }} aria-hidden="true">
      <img className={share >= 1 ? '' : secret ? 'secret' : 'off'} src={src(id)} width={size} height={size} alt="" loading="lazy" draggable={false} />
      {share > 0 && share < 1 && !secret && (
        <img src={src(id)} width={size} height={size} alt="" loading="lazy" draggable={false} style={{ clipPath: `inset(${100 - share * 100}% 0 0 0)` }} />
      )}
    </span>
  )
}

const LAND = ['open0', 'open1', 'open2', 'open3'] as const

/** Die Verleihung eines Abzeichens. Ein Tipp irgendwohin geht weiter. */
export function BadgeShow({ def, date, settings: s, onClose }: { def: AchievementDef; /** Tag der Freischaltung beim späteren Ansehen */ date?: string; settings: Settings; onClose: () => void }) {
  const reduce = s.reduceMotion
  const canvas = useRef<HTMLCanvasElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const rank = badgeRank(def.rarity), color = RARITY_COLOR[def.rarity]

  useEffect(() => {
    warm(s.sound, ['charge', LAND[rank]])
    if (!reduce) mineSound(s.sound, 'charge', { rate: 0.9 + rank * 0.12, volume: 0.7 })
    return playBadge(canvas.current!, {
      id: def.id, rarity: def.rarity, color, still: reduce,
      space: () => text.current!.offsetTop,
      onLand: () => {
        setReady(true)
        mineSound(s.sound, LAND[rank], { volume: 0.85 })
        buzz(s.haptics, rank > 1 ? [60, 40, 140] : [50])
      },
    }, () => { setReady(true); setFailed(true) })
    // Läuft genau einmal pro Einblendung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return createPortal(
    <motion.div className={`crystal goal-hit badge-show ${ready ? 'ready' : ''} ${reduce ? 'still' : ''}`} style={{ '--rarity': color } as React.CSSProperties} role="dialog" aria-modal="true" aria-label={`Abzeichen ${def.name}`} onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="crystal-space">{failed && <BadgeArt id={def.id} size={200} />}</div>
      <div className="crystal-text" ref={text}>
        <div className="goal-title">{date ? RARITY_LABEL[def.rarity] : 'Neues Abzeichen'}</div>
        <h2>{def.name}</h2>
        <p>{def.text}</p>
        <div className="badge-pill">{date ? `Verdient am ${date}` : RARITY_LABEL[def.rarity]}</div>
        <button className="btn-primary" autoFocus onClick={onClose}>Weiter</button>
      </div>
    </motion.div>,
    document.body,
  )
}
