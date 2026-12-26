import { materialIndex } from '../../game/mine'

/** Fertig gerechnetes 3D-Bild eines Ausbaus im Material seiner Stufe (public/werkzeuge). */
export function UpgradeIcon({ id, level, size = 60 }: { id: string; level: number; size?: number }) {
  return <img src={`${import.meta.env.BASE_URL}werkzeuge/${id}-${materialIndex(level)}.webp`} width={size} height={size} alt="" draggable={false} className={`up-svg ${id === 'drache' || id === 'haendler' ? 'bust' : ''}`} />
}
