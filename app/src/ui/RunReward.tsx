import { motion } from 'framer-motion'
import { CARD_BY_ID } from '../config/draft'
import { db } from '../db/db'
import { pickReward } from '../db/run'
import type { RunRecord } from '../db/types'
import { DraftCardFace } from './DraftCardFace'

/** Belohnung nach einem Plan-Workout im Run: eine von drei Möglichkeiten fürs Deck, oder verzichten. */
export function RunReward({ run, workoutId }: { run: RunRecord; workoutId: number }) {
  const reward = run.rewards.find((r) => r.workoutId === workoutId)
  if (!reward) return null
  const options = reward.done == null ? reward.offer : reward.done ? [reward.done] : []
  return (
    <motion.section className="section" aria-label="Belohnung für dein Deck" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
      <h2>{reward.done == null ? 'Wähle eine für dein Deck' : reward.done ? 'Neu in deinem Deck' : 'Deck bleibt, wie es ist'}</h2>
      <div className="dcards">
        {options.map((o) => {
          const [kind, id] = o.split(':')
          const card = CARD_BY_ID[id]
          return card && (
            <DraftCardFace
              key={o}
              card={card}
              label={kind === 'plus' ? 'Verbessern: zählt doppelt für die Glücksleiste' : 'Neue Karte'}
              onClick={reward.done == null ? () => void pickReward(db, run.id!, workoutId, o) : undefined}
            />
          )
        })}
      </div>
      {reward.done == null && (
        <button className="btn-ghost" onClick={() => void pickReward(db, run.id!, workoutId, null)}>Keine nehmen, Deck klein halten</button>
      )}
    </motion.section>
  )
}
