import { animate, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import type { Settings } from '../db/types'
import { useProfile, useRewardState } from '../db/settings'
import { levelFromXp, rankForLevel } from '../game/level'
import { activeEffect, rankRewards } from '../game/rewards'
import { prRarity, type PersonalRecord } from '../game/pr'
import { fmtInt } from '../lib/format'
import { buzz } from '../lib/haptics'
import { recordText } from '../lib/records'
import { playSound } from '../lib/sound'
import { MINE, ORE_BY_ID } from '../config/mine'
import type { OreBag } from '../game/mine'
import { formatMoney } from '../game/money'
import { OreIcon } from './mine/OreIcon'
import { RankBadge } from './RankBadge'

export interface CelebrationData {
  /** Fehlt bei einem reinen Level-Up */
  record?: { exercise: string; prs: PersonalRecord[]; timed?: boolean }
  xpGained: number
  xpBefore: number
  xpAfter: number
  streakDays: number
  /** Erz aus diesem Satz (fehlt bei Mehrtraining) */
  ores?: OreBag
  /** Goldader: der Satz hat ein Vielfaches gebracht */
  vein?: boolean
}

/** Fünfzackiger Stern für Rekorde und Level-Ups */
const STAR = 'M52 34L59.1 49.3L75.8 51.3L63.4 62.7L66.7 79.2L52 71L37.3 79.2L40.6 62.7L28.2 51.3L44.9 49.3Z'
const COUNT_DELAY = 0.45
const COUNT_TIME = 0.9
const IMPACT = COUNT_DELAY + COUNT_TIME

function Confetti({ colors }: { colors: string[] }) {
  const bits = useMemo(
    () =>
      Array.from({ length: 44 }, () => {
        const angle = Math.random() * Math.PI * 2
        const dist = 120 + Math.random() * 200
        return {
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist * 0.8,
          rot: Math.random() * 720 - 360,
          size: 6 + Math.random() * 7,
          delay: IMPACT + Math.random() * 0.12,
        }
      }),
    [],
  )
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <motion.i
          key={i}
          style={{ background: colors[i % colors.length], width: b.size, height: b.size * 0.55 }}
          initial={{ x: 0, y: 0, opacity: 0, rotate: 0 }}
          animate={{ x: b.x, y: [0, b.y, b.y + 320], opacity: [0, 1, 1, 0], rotate: b.rot }}
          transition={{ duration: 2, delay: b.delay, ease: 'easeOut' }}
        />
      ))}
    </div>
  )
}

/** Rekord- und Level-Up-Moment. Bei reduzierter Bewegung steht sofort das Endbild. */
export function Celebration({ data, settings: s, onClose }: { data: CelebrationData; settings: Settings; onClose: () => void }) {
  const reduce = s.reduceMotion
  const before = levelFromXp(data.xpBefore)
  const after = levelFromXp(data.xpAfter)
  const levelUp = after.level > before.level
  const rank = rankForLevel(after.level)
  const rankUp = rank.index > rankForLevel(before.level).index
  const profile = useProfile()
  const confetti = activeEffect(profile?.effect, useRewardState(profile)).colors
  // Nach einem Prestige ist alles schon freigeschaltet
  const news = rankUp && !profile?.prestige ? [`Titel ${rank.title}`, ...rankRewards(rank.index)] : []
  const color = rankUp && !data.record ? rank.color : 'var(--lime)'

  const main = data.record?.prs[0]
  const text = main ? recordText(main, s, data.record!.timed) : null
  const from = main ? main.previous : before.level
  const to = main ? main.value : after.level
  const [shown, setShown] = useState(reduce ? to : from)

  useEffect(() => {
    playSound(s.sound, main ? 'record' : 'level')
    if (reduce) {
      buzz(s.haptics, 60)
      return
    }
    const count = animate(from, to, { delay: COUNT_DELAY, duration: COUNT_TIME, ease: 'easeOut', onUpdate: setShown })
    const hit = setTimeout(() => {
      count.stop() // auch bei ruckelnden Geräten bleibt der echte Endwert stehen
      setShown(to)
      buzz(s.haptics, [60, 40, 140])
    }, IMPACT * 1000)
    return () => {
      count.stop()
      clearTimeout(hit)
    }
    // Läuft genau einmal pro Einblendung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <motion.div
      className="celebrate"
      role="dialog"
      aria-modal="true"
      aria-label={main ? 'Neuer Rekord' : 'Level-Up'}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="celebrate-inner"
        animate={reduce ? undefined : { x: [0, -11, 10, -8, 6, -3, 0], y: [0, 5, -5, 4, -2, 1, 0] }}
        transition={{ delay: IMPACT, duration: 0.45 }}
      >
        <div className="badge-wrap">
          {!reduce &&
            [0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="shock"
                style={{ borderColor: color }}
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 3.4, opacity: [0, 0.8, 0] }}
                transition={{ delay: IMPACT + i * 0.16, duration: 1.1, ease: 'easeOut' }}
              />
            ))}
          {!reduce && <Confetti colors={confetti} />}
          {rankUp && !data.record ? (
            <motion.div initial={reduce ? false : { y: -320, rotate: -200, scale: 0.4 }} animate={{ y: 0, rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 170, damping: 15 }}>
              <RankBadge rank={rank.index} size={220} />
            </motion.div>
          ) : (
          <motion.svg
            width="104"
            height="118"
            viewBox="0 0 104 118"
            aria-hidden="true"
            initial={reduce ? false : { y: -320, rotate: -200, scale: 0.4 }}
            animate={{ y: 0, rotate: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 170, damping: 15 }}
          >
            <path d="M52 4 100 31v56L52 114 4 87V31z" fill="var(--hero)" stroke={color} strokeWidth="5" />
            <path d={STAR} fill={color} />
          </motion.svg>
          )}
        </div>

        <div className="eyebrow" style={{ color }}>
          {main ? `Neuer Rekord · ${prRarity(main)}` : rankUp ? `Neuer Rang · Stufe ${rank.index + 1}` : 'Level-Up'}
        </div>
        <div className="celebrate-name" style={!main && rankUp ? { color: rank.color, fontSize: 30 } : undefined}>
          {main ? data.record!.exercise : rank.title}
        </div>
        <div className="celebrate-value" aria-label={`${text ? text.format(to) : to} ${text?.unit ?? ''}`}>
          <span className="num" aria-hidden="true">{text ? text.format(shown) : Math.round(shown)}</span>
          {text && <span className="unit" aria-hidden="true">{text.unit}</span>}
        </div>
        <div className="celebrate-sub">
          {text ? `${text.label} · ${text.diff}` : rankUp ? rank.blurb : `Du hast Level ${after.level} erreicht`}
        </div>

        {data.ores && (
          <motion.div
            className={`celebrate-ore${data.vein ? ' is-vein' : ''}`}
            initial={reduce ? false : { scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: reduce ? 0 : IMPACT + 0.15, type: 'spring', stiffness: 260, damping: 14 }}
          >
            {data.vein && <strong>Goldader! {MINE.veinMult}× Erz</strong>}
            <div>
              {Object.entries(data.ores).map(([id, n]) => (
                <span key={id}><OreIcon id={id} size={40} />+{formatMoney(n)} {ORE_BY_ID[id]?.name}</span>
              ))}
            </div>
          </motion.div>
        )}

        <div className="card celebrate-xp">
          <div className="card-row">
            <span className="num" style={{ color: 'var(--lime)', fontSize: 26 }}>+{fmtInt(data.xpGained)} XP</span>
            <span className="num" style={{ color: 'var(--violet)', fontWeight: 700 }}>
              {levelUp ? `LEVEL UP: ${after.level}` : `Level ${after.level}`}
            </span>
          </div>
          <div className="bar xp">
            <motion.div
              initial={reduce ? false : { width: `${before.progress * 100}%` }}
              animate={{ width: levelUp ? '100%' : `${after.progress * 100}%` }}
              transition={{ delay: reduce ? 0 : IMPACT + 0.2, duration: 0.8, ease: 'easeOut' }}
            />
          </div>
          <div className="muted">
            {news.length
              ? `Neu freigeschaltet: ${news.join(', ')}`
              : after.isMax
                ? 'Maximales Level erreicht'
                : `Noch ${fmtInt(after.xpRemaining)} XP bis Level ${after.level + 1}`}
          </div>
        </div>

        <div className="stats celebrate-tiles">
          {(data.record?.prs.slice(1) ?? []).map((p) => {
            const t = recordText(p, s, data.record!.timed)
            return (
              <div className="stat" key={p.type}>
                <span className="eyebrow">{p.type === 'oneRm' ? '1RM' : p.type === 'reps' ? 'Wdh.' : 'Pace'}</span>
                <span className="num" style={{ color: 'var(--lime)' }}>{t.format(p.value)}</span>
              </div>
            )
          })}
          <div className="stat">
            <span className="eyebrow">Streak</span>
            <span className="num" style={{ color: 'var(--orange)' }}>{data.streakDays}</span>
          </div>
        </div>
      </motion.div>
      <div className="footer-actions celebrate-foot">
        <button className="btn-primary" autoFocus onClick={onClose}>Weiter</button>
      </div>
    </motion.div>
  )
}
