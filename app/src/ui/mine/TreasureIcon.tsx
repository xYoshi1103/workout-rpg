import { TREASURE_BY_ID } from '../../config/mine'

export const treasureImage = (id: string) => `${import.meta.env.BASE_URL}schaetze/${id}.webp`

/** Fertig gerechnetes 3D-Bild eines Schatzes (public/schaetze). */
export function TreasureIcon({ id, size = 64 }: { id: string; size?: number }) {
  if (!TREASURE_BY_ID[id]) return null
  return <img className="treasure-icon" src={treasureImage(id)} width={size} height={size} alt="" draggable={false} />
}
