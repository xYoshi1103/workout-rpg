import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { Settings } from '../db/types'
import { prRarity, type PersonalRecord } from '../game/pr'
import { buzz } from '../lib/haptics'
import { mineSound, warm } from '../lib/mineSound'
import { recordText } from '../lib/records'
import { RECORD_TONE, type Tone } from './crystal'
import { playCrystalShow, type ShowOptions } from './crystalShow'
import { TargetIcon } from './GoalHit'

export interface CelebrationData {
  exercise: string
  prs: PersonalRecord[]
  timed?: boolean
  /** Dabei auch das Ziel vom letzten Mal geschafft */
  goal?: boolean
}

/** Farben der Funken */
const SPARKS = ['#c6ff3d', '#22d3ee', '#a78bfa', '#ff8a3d', '#ffd84d']

interface MomentProps {
  settings: Settings
  label: string
  eyebrow: string
  title: string
  tone: Tone
  /** Kurze Zahl für den Fall, dass die Bilder nicht laden */
  plain: string
  show: Pick<ShowOptions, 'from' | 'to' | 'fromTone' | 'unit'>
  onClose: () => void
  children: React.ReactNode
}

/** Gemeinsame Bühne: Die alte Zahl zerspringt, die neue kommt aus den Splittern. */
function CrystalMoment({ settings: s, label, eyebrow, title, tone, plain, show, onClose, children }: MomentProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const reduce = s.reduceMotion

  useEffect(() => {
    warm(s.sound, [...(reduce ? [] : ['riser', 'shatter'] as const), 'record'])
    return playCrystalShow(canvas.current!, {
      ...show, tone, sparks: SPARKS, still: reduce,
      space: () => text.current!.offsetTop,
      onStart: () => {
        setReady(true)
        if (!reduce) mineSound(s.sound, 'riser', { rate: 1.3, volume: 0.45 })
      },
      onHit: () => {
        if (!reduce) mineSound(s.sound, 'shatter', { rate: 1.1, volume: 0.6 })
        mineSound(s.sound, 'record', { volume: 0.9 })
        buzz(s.haptics, reduce ? 60 : [60, 40, 140])
      },
    }, () => { setReady(true); setFailed(true) })
    // Läuft genau einmal pro Einblendung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <motion.div
      className={`crystal ${ready ? 'ready' : ''} ${reduce ? 'still' : ''}`}
      style={{ '--tone': tone[0] } as React.CSSProperties}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <div className="crystal-space">{failed && <span className="num" aria-hidden="true">{plain}</span>}</div>
      <div className="crystal-text" ref={text}>
        <div className="crystal-eyebrow">{eyebrow}</div>
        <h2 className={title.length > 14 ? 'long' : ''} lang="de">{title}</h2>
        {children}
        <button className="btn-primary" autoFocus onClick={onClose}>Weiter</button>
      </div>
    </motion.div>
  )
}

/** Rekord-Moment nach einer Übung */
export function Celebration({ data, settings: s, onClose }: { data: CelebrationData; settings: Settings; onClose: () => void }) {
  const { exercise, prs, timed } = data
  const text = recordText(prs[0], s, timed)
  const rarity = prRarity(prs[0])
  const from = text.format(prs[0].previous), to = text.format(prs[0].value)
  const tone = RECORD_TONE[rarity]
  return (
    <CrystalMoment
      settings={s} tone={tone} plain={`${to} ${text.unit}`}
      label={`Neuer Rekord: ${exercise}, ${text.label} ${to} ${text.unit}`}
      eyebrow={`Neuer Rekord · ${rarity}`} title={exercise}
      show={{ from, to, fromTone: tone, unit: text.unit }}
      onClose={onClose}
    >
      <p>{text.label}<br />{text.diff}</p>
      {(prs.length > 1 || data.goal) && (
        <div className="crystal-extra">
          {data.goal && <span className="goal"><TargetIcon size={16} /> Ziel vom letzten Mal geschafft</span>}
          {prs.slice(1).map((p) => {
            const t = recordText(p, s, timed)
            return <span key={p.type}>{t.label} <b className="num">{t.format(p.value)} {t.unit}</b></span>
          })}
        </div>
      )}
    </CrystalMoment>
  )
}
