import type { CSSProperties } from 'react'
import { ORE_BY_ID, ORES } from '../../config/mine'

/** Ab diesem Erz leuchtet das Bild ein Lichtstreif läuft darüber und kleine Sterne funkeln. */
const RARE_FROM = ORES.findIndex((o) => o.id === 'diamant')

export const oreImage = (id: string, smelted = false) => `${import.meta.env.BASE_URL}erze/${id}${smelted ? '-p' : ''}.webp`

/** Fertig gerechnetes 3D-Bild eines Erzes (public/erze). */
export function OreIcon({ id, size = 40, glow = true, smelted = false }: { id: string; size?: number; glow?: boolean; /** Als Barren oder Block zeigen */ smelted?: boolean }) {
  const ore = ORE_BY_ID[id]
  if (!ore) return null
  const src = oreImage(id, smelted && !!ore.product)
  const rare = glow && ORES.indexOf(ore) >= RARE_FROM
  return (
    <span className={`ore-icon ${rare ? 'rare' : ''}`} aria-hidden="true" style={{ width: size, height: size, '--ore': ore.colors[3], '--img': `url("${src}")` } as CSSProperties}>
      <img src={src} width={size} height={size} alt="" draggable={false} />
      {rare && size >= 48 && <><i /><i /><i /></>}
    </span>
  )
}
