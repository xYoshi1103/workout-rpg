import { badgePath } from './crystal'
import { RANKS } from '../config/balance'

/** Rang-Medaille, als 3D-Bild gerendert. Je höher der Rang, desto aufwendiger: Flügel, Krone, Sternform. */
export function RankBadge({ rank, size, className }: { rank: number; size: number; className?: string }) {
  const i = Math.max(0, Math.min(RANKS.length - 1, rank))
  return <img className={`rank-badge ${className ?? ''}`} src={`${import.meta.env.BASE_URL}${badgePath(i)}.webp`} width={size} height={size} alt="" />
}
