import type { ChestTier } from '../../config/engagement'

export const CHEST_COLOR: Record<ChestTier, { glow: string }> = {
  wood: { glow: '#ff9d52' },
  silver: { glow: '#6fe3ff' },
  gold: { glow: '#ffd84d' },
}

/** Geschlossene Kiste als fertiges 3D-Bild (public/kisten). Das Öffnen zeichnet chestCanvas.ts. */
export function ChestArt({ tier, size = 132 }: { tier: ChestTier; size?: number }) {
  return <img src={`${import.meta.env.BASE_URL}kisten/${tier}-0.webp`} width={size} height={size} alt="" draggable={false} />
}
