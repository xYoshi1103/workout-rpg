import { motion } from 'framer-motion'
import { levelFromXp } from '../game/level'
import { fmtInt } from '../lib/format'

/** Schmaler Level-Balken im Workout-Modus: füllt sich nach jedem Satz. */
export function XpBar({ xp }: { xp: number }) {
  const lv = levelFromXp(xp)
  return (
    <div className="xpbar" aria-label={`Level ${lv.level}, noch ${lv.xpRemaining} XP`}>
      <span className="num">Lv {lv.level}</span>
      <div className="bar xp">
        <motion.div
          key={lv.level}
          initial={false}
          animate={{ width: `${lv.progress * 100}%` }}
          transition={{ duration: 0.6, ease: 'easeOut', delay: 0.35 }}
        />
      </div>
      <span className="num muted">{lv.isMax ? 'MAX' : `${fmtInt(lv.xpRemaining)} XP`}</span>
    </div>
  )
}
