import { MAX_LEVEL, RANKS } from '../config/balance'
import { rankIndex } from './level'

export interface LevelShow {
  /** Rang vorher und nachher */
  fromRank: number
  rank: number
  rankUp: boolean
  /** Ringstücke: so viele Level liegen zwischen diesem und dem nächsten Rang */
  steps: number
  filled: number
  left: number
  /** Nächster Rang, null in der letzten Stufe (danach kommt Prestige) */
  next: { rank: number; title: string } | null
}

/** Was das Level-Up-Bild zeigt: Weg vom aktuellen Rang bis zum nächsten. */
export function levelShow(before: number, after: number): LevelShow {
  const rank = rankIndex(after)
  const fromRank = rankIndex(before)
  const start = RANKS[rank].fromLevel
  const nextRank = RANKS[rank + 1]
  const steps = (nextRank?.fromLevel ?? MAX_LEVEL) - start
  const filled = Math.min(steps, after - start)
  return { fromRank, rank, rankUp: rank > fromRank, steps, filled, left: steps - filled, next: nextRank ? { rank: rank + 1, title: nextRank.title } : null }
}
