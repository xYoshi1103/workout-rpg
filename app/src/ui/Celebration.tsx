import { animate, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import type { Settings } from '../db/types'
import { levelFromXp, titleForLevel } from '../game/level'
import { prRarity, type PersonalRecord } from '../game/pr'
import { fmtInt } from '../lib/format'
import { buzz } from '../lib/haptics'
import { recordText } from '../lib/records'
import { playSound } from '../lib/sound'

export interface CelebrationData {
  /** Fehlt bei einem reinen Level-Up */
  record?: { exercise: string; prs: PersonalRecord[]; timed?: boolean }
  xpGained: number
  xpBefore: number
  xpAfter: number
  streakDays: number
}

const COLORS = ['#c6ff3d', '#22d3ee', '#a78bfa', '#ff8a3d', '#ff4d7d']
const COUNT_DELAY = 0.45
const COUNT_TIME = 0.9
const IMPACT = COUNT_DELAY + COUNT_TIME

function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 44 }, (_, i) => {
        const angle = Math.random() * Math.PI * 2
        const dist = 120 + Math.random() * 200
        return {
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist * 0.8,
          rot: Math.random() * 720 - 360,
          color: COLORS[i % COLORS.length],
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
          style={{ background: b.color, width: b.size, height: b.size * 0.55 }}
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
  const reduce = !!useReducedMotion() || s.reduceMotion
  const before = levelFromXp(data.xpBefore)
  const after = levelFromXp(data.xpAfter)
  const levelUp = after.level > before.level
  const newTitle = titleForLevel(after.level) !== titleForLevel(before.level) ? titleForLevel(after.level) : null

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
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 3.4, opacity: [0, 0.8, 0] }}
                transition={{ delay: IMPACT + i * 0.16, duration: 1.1, ease: 'easeOut' }}
              />
            ))}
          {!reduce && <Confetti />}
          <motion.svg
            width="104"
            height="118"
            viewBox="0 0 104 118"
            aria-hidden="true"
            initial={reduce ? false : { y: -320, rotate: -200, scale: 0.4 }}
            animate={{ y: 0, rotate: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 170, damping: 15 }}
          >
            <path d="M52 4 100 31v56L52 114 4 87V31z" fill="#1a1140" stroke="var(--lime)" strokeWidth="5" />
            <path d="m52 36 7.6 15.6 17.2 2.4-12.5 12 3 17.1L52 75l-15.3 8.1 3-17.1-12.5-12 17.2-2.4z" fill="var(--lime)" />
          </motion.svg>
        </div>

        <div className="eyebrow" style={{ color: 'var(--lime)' }}>
          {main ? `Neuer Rekord · ${prRarity(main)}` : 'Level-Up'}
        </div>
        <div className="celebrate-name">{main ? data.record!.exercise : titleForLevel(after.level)}</div>
        <div className="celebrate-value" aria-label={`${text ? text.format(to) : to} ${text?.unit ?? ''}`}>
          <span className="num" aria-hidden="true">{text ? text.format(shown) : Math.round(shown)}</span>
          {text && <span className="unit" aria-hidden="true">{text.unit}</span>}
        </div>
        <div className="celebrate-sub">{text ? `${text.label} · ${text.diff}` : `Du hast Level ${after.level} erreicht`}</div>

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
            {newTitle
              ? `Neuer Titel freigeschaltet: ${newTitle}`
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
