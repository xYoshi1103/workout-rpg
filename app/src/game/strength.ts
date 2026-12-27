import { CARDIO_MIN_PER_KM, CARDIO } from '../config/balance'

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

type Endurance = { distanceKm?: number; durationSec?: number }
/** Lauf oder Cardio am Gerät (nur Zeit), also kein Kraftsatz */
export const isEndurance = (s: Endurance): boolean => !!s.distanceKm || !!s.durationSec
/** Gewertete Minuten von so vielen Cardio-Minuten am Stück */
export const cardioCredit = (min: number): number =>
  Math.min(min, CARDIO.fullUntil) +
  Math.max(0, Math.min(min, CARDIO.halfUntil) - CARDIO.fullUntil) * CARDIO.halfRate +
  Math.max(0, min - CARDIO.halfUntil) * CARDIO.restRate
/** Dauer eines Cardio-Eintrags in Minuten. Schneller als 3 min je km läuft niemand, ohne Zeitangabe wird geschätzt. */
export const cardioMinutes = (s: Endurance): number => (s.durationSec ? Math.max(s.durationSec / 60, (s.distanceKm ?? 0) * 3) : (s.distanceKm ?? 0) * CARDIO_MIN_PER_KM)

/** Cardio nach Zeit, umgerechnet in Laufkilometer. Zählt für Erz und Boss, nie als gelaufene Strecke. */
export const machineKm = (s: Endurance): number => (s.distanceKm ? 0 : (s.durationSec ?? 0) / 60 / CARDIO_MIN_PER_KM)

/** Pace in Sekunden pro km. */
export function paceSecPerKm(durationSec: number, distanceKm: number): number {
  return distanceKm > 0 ? durationSec / distanceKm : 0
}
