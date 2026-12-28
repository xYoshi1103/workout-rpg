/** Tiefenbohrung: Gold setzen, der Faktor steigt, rechtzeitig hochziehen. Nur Spielgeld aus dem Training. */
export const DIVE = {
  /** So oft stürzt der Stollen sofort ein (×1,00): der Einsatz ist weg */
  instant: 0.05,
  /** Höchster Faktor, dort wird automatisch ausgezahlt */
  max: 100,
  /** Wachstum je Sekunde */
  growth: 0.16,
  /** Anlauf in Sekunden, so lange steht der Faktor auf 1 */
  windup: 0.6,
}

/**
 * Einsturzpunkt für eine Zufallszahl 0..1. Die Chance, den Faktor m (> 1) zu erreichen,
 * ist (1 - instant) / m: auf lange Sicht verliert man also ein wenig.
 */
export function crashPoint(r: number): number {
  if (r < DIVE.instant) return 1
  // r läuft von instant bis 1, daraus wird u von 0 bis 1
  const u = (r - DIVE.instant) / (1 - DIVE.instant)
  return Math.max(1.01, Math.min(DIVE.max, Math.floor((100 / (1 - u))) / 100))
}

export const chanceFor = (m: number) => (m <= 1 ? 1 : (1 - DIVE.instant) / m)

export const multAt = (seconds: number) => Math.exp(DIVE.growth * Math.max(0, seconds - DIVE.windup))
