import { AnimatePresence, motion } from 'framer-motion'
import { bossLeft, type Boss } from '../game/quests'
import { monthBossPicture } from './MonthBossRow'

/** Schlanke Boss-Leiste im Workout: schrumpft nach jedem Satz, wackelt beim Treffer. */
export function BossBar({ boss, hit }: { boss: Boss; hit: { id: number; text: string } | null }) {
  return (
    <div className="bossbar" aria-label={`${boss.name}: ${boss.hpPercent} Prozent Lebenspunkte`}>
      <img src={monthBossPicture(boss, bossLeft(boss))} width={48} height={48} alt={boss.name} />
      <motion.div
        key={hit?.id ?? 'idle'}
        className="bar boss slim"
        animate={hit ? { x: [0, -5, 5, -3, 0] } : undefined}
        transition={{ duration: 0.3 }}
      >
        <motion.div initial={false} animate={{ width: `${boss.hpPercent}%` }} transition={{ duration: 0.5, delay: 0.25, ease: 'easeOut' }} />
      </motion.div>
      <span className="num muted" style={{ minWidth: 40, textAlign: 'right' }}>{boss.hpPercent} %</span>
      <AnimatePresence>
        {hit && (
          <motion.span
            key={hit.id}
            className="boss-hit"
            aria-hidden="true"
            initial={{ opacity: 0, y: 4, scale: 0.8 }}
            animate={{ opacity: [0, 1, 1, 0], y: -18, scale: 1 }}
            transition={{ duration: 1.1 }}
          >
            −{hit.text}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}
