/** Geschaetztes 1RM nach Epley: w * (1 + reps / 30). Bei 1 Wiederholung = das Gewicht selbst. */
export function epley1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0
  if (reps === 1) return weightKg
  return weightKg * (1 + reps / 30)
}

/** Volumen eines Satzes in kg (Gewicht x Wiederholungen). */
export function setVolume(weightKg: number, reps: number): number {
  return Math.max(0, weightKg) * Math.max(0, reps)
}

/** Pace in Sekunden pro km. */
export function paceSecPerKm(durationSec: number, distanceKm: number): number {
  return distanceKm > 0 ? durationSec / distanceKm : 0
}
