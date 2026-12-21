/** Kurze Vibration, wenn Haptik aktiv ist und das Geraet sie kann. */
export function buzz(enabled: boolean, pattern: number | number[] = 12): void {
  if (!enabled) return
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(pattern)
}
