import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { Settings } from '../db/types'
import { useProfile, useRewardState } from '../db/settings'
import { levelFromXp, rankForLevel } from '../game/level'
import { levelShow } from '../game/levelShow'
import { activeEffect, rankRewards } from '../game/rewards'
import { prRarity, type PersonalRecord } from '../game/pr'
import { buzz } from '../lib/haptics'
import { mineSound, warm } from '../lib/mineSound'
import { recordText } from '../lib/records'
import { RANK_TONES, RECORD_TONE, type Tone } from './crystal'
import { playCrystalShow, type ShowOptions } from './crystalShow'
import { TargetIcon } from './GoalHit'
import { RankBadge } from './RankBadge'

export interface CelebrationData {
  /** Fehlt bei einem reinen Level-Up */
  record?: { exercise: string; prs: PersonalRecord[]; timed?: boolean }
  xpBefore: number
  xpAfter: number
  /** Dabei auch das Ziel vom letzten Mal geschafft */
  goal?: boolean
}

interface MomentProps {
  settings: Settings
  label: string
  eyebrow: string
  title: string
  tone: Tone
  /** Kurze Zahl für den Fall, dass die Bilder nicht laden */
  plain: string
  show: Pick<ShowOptions, 'from' | 'to' | 'fromTone' | 'ring' | 'badge' | 'unit'>
  tune: 'record' | 'level' | 'rank'
  onClose: () => void
  children: React.ReactNode
}

/** Gemeinsame Bühne: Die alte Zahl zerspringt, die neue kommt aus den Splittern. */
function CrystalMoment({ settings: s, label, eyebrow, title, tone, plain, show, tune, onClose, children }: MomentProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const profile = useProfile()
  const sparks = activeEffect(profile?.effect, useRewardState(profile)).colors
  const reduce = s.reduceMotion

  useEffect(() => {
    warm(s.sound, [...(reduce ? [] : ['riser', 'shatter'] as const), tune === 'rank' ? 'open2' : tune])
    return playCrystalShow(canvas.current!, {
      ...show, tone, sparks, still: reduce,
      space: () => text.current!.offsetTop,
      onStart: () => {
        setReady(true)
        if (!reduce) mineSound(s.sound, 'riser', { rate: 1.3, volume: 0.45 })
      },
      onHit: () => {
        if (!reduce) mineSound(s.sound, 'shatter', { rate: 1.1, volume: 0.6 })
        if (tune === 'rank') mineSound(s.sound, 'open2', { volume: 0.8 })
        else mineSound(s.sound, tune, { volume: 0.9 })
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

function RecordMoment({ data, settings: s, onClose }: { data: CelebrationData; settings: Settings; onClose: () => void }) {
  const { exercise, prs, timed } = data.record!
  const text = recordText(prs[0], s, timed)
  const rarity = prRarity(prs[0])
  const from = text.format(prs[0].previous), to = text.format(prs[0].value)
  const tone = RECORD_TONE[rarity]
  return (
    <CrystalMoment
      settings={s} tune="record" tone={tone} plain={`${to} ${text.unit}`}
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

function LevelMoment({ data, settings: s, onClose }: { data: CelebrationData; settings: Settings; onClose: () => void }) {
  const profile = useProfile()
  const before = levelFromXp(data.xpBefore).level
  const after = levelFromXp(data.xpAfter).level
  const show = levelShow(before, after)
  const rank = rankForLevel(after)
  // Nach einem Prestige ist alles schon freigeschaltet
  const news = show.rankUp && !profile?.prestige ? rankRewards(rank.index) : []
  return (
    <CrystalMoment
      settings={s} tune={show.rankUp ? 'rank' : 'level'} tone={RANK_TONES[rank.index]} plain={String(after)}
      label={show.rankUp ? `Neuer Rang: ${rank.title}, Level ${after}` : `Level-Up: Level ${after}`}
      eyebrow={show.rankUp ? 'Neuer Rang' : 'Level-Up'} title={rank.title}
      show={{
        from: String(before), to: String(after), fromTone: RANK_TONES[show.fromRank],
        ...(show.rankUp ? { badge: rank.index } : { ring: { steps: show.steps, filled: show.filled } }),
      }}
      onClose={onClose}
    >
      {show.rankUp ? (
        <>
          <p>{rank.blurb}</p>
          {news.length > 0 && <div className="crystal-extra"><span>Neu: {news.join(', ')}</span></div>}
        </>
      ) : (
        <div className="crystal-next">
          <span>
            {show.left === 0 ? 'Höchstes Level erreicht. Prestige wartet.' : <>Noch <b>{show.left} Level</b> bis {show.next ? show.next.title : 'Prestige'}</>}
          </span>
          {show.next && <RankBadge rank={show.next.rank} size={48} />}
        </div>
      )}
    </CrystalMoment>
  )
}

/** Rekord- und Level-Up-Moment. Kommt beides zusammen, folgt das Level-Up auf den Rekord. */
export function Celebration({ data, settings, onClose }: { data: CelebrationData; settings: Settings; onClose: () => void }) {
  const levelUp = levelFromXp(data.xpAfter).level > levelFromXp(data.xpBefore).level
  const [recordDone, setRecordDone] = useState(!data.record?.prs.length)
  if (!recordDone) return <RecordMoment data={data} settings={settings} onClose={() => (levelUp ? setRecordDone(true) : onClose())} />
  return <LevelMoment data={data} settings={settings} onClose={onClose} />
}
