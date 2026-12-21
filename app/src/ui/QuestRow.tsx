import { motion } from 'framer-motion'
import type { Settings } from '../db/types'
import type { Quest } from '../game/quests'
import { fmtQuestProgress, fmtQuestValue, questTitle } from '../lib/questText'

/** Kompakte Quest-Zeile mit Balken. Erledigte Quests tragen einen Stempel. */
export function QuestRow({ q, s, reward = `+${q.reward} XP` }: { q: Quest; s: Settings; reward?: string }) {
  const share = Math.min(1, q.target > 0 ? q.progress / q.target : 0)
  return (
    <div className="quest-row">
      <div className="card-row">
        <span style={{ fontWeight: 600 }}>{questTitle(q, s)}</span>
        {q.done ? <span className="stamp small">Erledigt</span> : <span className="reward">{reward}</span>}
      </div>
      <div className="bar quest slim" role="progressbar" aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={questTitle(q, s)}>
        <motion.div initial={{ width: 0 }} animate={{ width: `${share * 100}%` }} transition={{ duration: 0.7, ease: 'easeOut' }} />
      </div>
      <span className="muted" style={{ fontSize: 13 }}>
        {fmtQuestProgress(q.unit, q.progress, s)} von {fmtQuestValue(q.unit, q.target, s)}
      </span>
    </div>
  )
}
