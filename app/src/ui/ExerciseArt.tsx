import { EXERCISE_BY_ID, getExercise } from '../config/exercises'

/** Färbung der Silberfigur je Rang: Neu, Bronze, Silber, Gold, Platin, Diamant, Meister, Legende */
const TINT = [
  '#8a90ab',
  'linear-gradient(160deg,#ffc28a,#c9712e)',
  '#f2f5ff',
  'linear-gradient(160deg,#ffe27a,#f0a81c)',
  'linear-gradient(160deg,#d6fff3,#6fdcc4)',
  'linear-gradient(160deg,#c6f4ff,#46c4ff)',
  'linear-gradient(160deg,#d3bbff,#8a52ff)',
  'linear-gradient(125deg,#ff6b8b,#ffd25e 28%,#5effa8 50%,#5ec8ff 72%,#d77bff)',
]

/** Bild der Übung. Eigene Übungen haben keines, sie zeigen das Motiv ihrer Muskelgruppe. */
export function exerciseImage(id: string): string {
  const name = EXERCISE_BY_ID[id] ? id : `g-${getExercise(id).group.replace('ü', 'u')}`
  return `${import.meta.env.BASE_URL}uebung/${name}.webp`
}

export function ExerciseArt({ id, rank = 2, size, className = '' }: { id: string; rank?: number; size?: number; className?: string }) {
  return (
    <span className={`fig ${className}`} style={{ '--src': `url("${exerciseImage(id)}")`, '--tint': TINT[rank] ?? TINT[2], width: size, height: size } as React.CSSProperties} aria-hidden="true">
      <i />
    </span>
  )
}
