/**
 * Kumpel: kleine Bergleute, die nebenher Gold schürfen. Sie arbeiten nur, solange der Proviant
 * aus dem Training reicht, und bringen immer weniger als das Training selbst.
 * Preise und Ertrag hängen an `base`, dem Wert einer üblichen Ausbeute: So wachsen sie mit der Mine.
 */
export const KUMPEL = {
  max: 30,
  maxLevel: 5,
  /** So lange versorgt ein Training die Kumpel */
  foodDays: 3,
  /** Voll ausgebaut bringen alle zusammen je Tag diesen Anteil einer Ausbeute */
  maxSharePerDay: 0.27,
  /** Untergrenze für `base`, solange es noch keine Ausbeute gibt */
  minBase: 500,
}

const DAY = 86400000

/** Erzsorte des i-ten Kumpels: je fünf eine bessere, höchstens so tief wie deine Mine. */
export const oreOf = (i: number, depth: number) => Math.min(5, depth, Math.floor(i / 5))

const weight = (lvl: number, ore: number) => (1 + ore) * (1 + lvl * 0.8)
const FULL = Array.from({ length: KUMPEL.max }, (_, i) => weight(KUMPEL.maxLevel, oreOf(i, 5))).reduce((a, b) => a + b, 0)

export function goldPerDay(levels: readonly number[], depth: number, base: number): number {
  const w = levels.reduce((a, lvl, i) => a + weight(lvl, oreOf(i, depth)), 0)
  return base * KUMPEL.maxSharePerDay * Math.sqrt(w / FULL)
}

/** Was jeder einzelne davon am Tag beiträgt */
export function sharesPerDay(levels: readonly number[], depth: number, base: number): number[] {
  const w = levels.map((lvl, i) => weight(lvl, oreOf(i, depth)))
  const sum = w.reduce((a, b) => a + b, 0), total = goldPerDay(levels, depth, base)
  return w.map((x) => (total * x) / sum)
}

/** Preis des nächsten Kumpels, null wenn der Stollen voll ist */
export const hireCost = (count: number, base: number) =>
  count >= KUMPEL.max ? null : Math.ceil(base * 0.25 * Math.pow(1.15, count))

/** Als Nächstes wird immer der schwächste (bei Gleichstand der erste) aufgelevelt. */
export function nextUpgrade(levels: readonly number[], base: number): { index: number; cost: number } | null {
  if (!levels.length) return null
  const low = Math.min(...levels)
  if (low >= KUMPEL.maxLevel) return null
  return { index: levels.indexOf(low), cost: Math.ceil(base * 0.2 * Math.pow(1.8, low)) }
}

/** Bis wann der Proviant reicht (0 = nie trainiert). `meals` sind die Zeitpunkte der Trainings. */
export const fedUntil = (meals: readonly number[]) => (meals.length ? Math.max(...meals) + KUMPEL.foodDays * DAY : 0)

/** Versorgte Zeit zwischen `from` und `to` in Tagen. Überlappende Vorräte zählen nur einmal. */
export function fedDays(meals: readonly number[], from: number, to: number): number {
  let done = from, sum = 0
  for (const at of [...meals].sort((a, b) => a - b)) {
    const start = Math.max(done, at), end = Math.min(to, at + KUMPEL.foodDays * DAY)
    if (end > start) {
      sum += end - start
      done = end
    }
  }
  return sum / DAY
}

export function median(values: readonly number[]): number {
  if (!values.length) return 0
  const s = [...values].sort((a, b) => a - b), m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
