/**
 * MOTIVATION: Ziele, Meisterschaft, Kisten, Glücksleiste, Vergleiche.
 * Nichts davon gibt XP, die Level-Kurve bleibt unberührt. Alles gibt es nur für den Plan
 * (nie für Mehrtraining) und nie als Strafe.
 */

/** Persönliche Ziele: ein Gewicht, das du einmal bewegen willst. */
export const GOALS = {
  /** Etappen zwischen Start und Ziel (die letzte ist das Ziel) */
  marks: 4,
  /** Etappen werden auf dieses Gewicht gerundet (kg) */
  roundKg: 2.5,
  maxActive: 5,
}

/** Übungs-Meisterschaft: Stufe n braucht base * n² Punkte. */
export const MASTERY = {
  base: 1,
  perWorkingSet: 1,
  perRecord: 5,
  maxLevel: 50,
}

/** Ränge der Meisterschaft: ab dieser Stufe trägt die Übung den Namen. */
export const MASTERY_TIERS: ReadonlyArray<{ level: number; name: string }> = [
  { level: 4, name: 'Bronze' },
  { level: 7, name: 'Silver' },
  { level: 10, name: 'Gold' },
  { level: 14, name: 'Platinum' },
  { level: 19, name: 'Diamond' },
  { level: 24, name: 'Master' },
  { level: 30, name: 'Legend' },
  { level: 37, name: 'Mythic' },
  // etwa 5 Jahre bei einer Übung pro Woche (3 Sätze + 1 Rekord)
  { level: 45, name: 'Infinity' },
]

/** Karten-Prestige: ab diesem Rang freiwillig zurück auf Anfang, dafür ein Stern. */
export const CARD_PRESTIGE = {
  fromTier: 'Legend',
  maxStars: 5,
}

/** Geist-Rennen: Vergleich mit deinem Satz von früher. */
export const GHOST = {
  /** So alt muss ein Satz mindestens sein, um "Vormonat" zu heißen (Tage) */
  monthDays: 21,
}

/** Anschauliche Vergleiche für bewegte Last. Aufsteigend nach Gewicht. */
export interface CompareItem {
  kg: number
  one: string
  many: string
}
export const COMPARES: readonly CompareItem[] = [
  { kg: 4, one: 'eine Katze', many: 'Katzen' },
  { kg: 15, one: 'ein Fahrrad', many: 'Fahrräder' },
  { kg: 70, one: 'eine Waschmaschine', many: 'Waschmaschinen' },
  { kg: 250, one: 'ein Klavier', many: 'Klaviere' },
  { kg: 1000, one: 'ein Kleinwagen', many: 'Kleinwagen' },
  { kg: 5000, one: 'ein Elefant', many: 'Elefanten' },
  { kg: 13000, one: 'ein Linienbus', many: 'Linienbusse' },
  { kg: 150000, one: 'ein Blauwal', many: 'Blauwale' },
  { kg: 10100000, one: 'der Eiffelturm', many: 'Eiffeltürme' },
  { kg: 5900000000, one: 'die Cheops-Pyramide', many: 'Cheops-Pyramiden' },
]

/**
 * Rekord-Kisten. Ein geplantes Workout mit echtem Rekord gibt eine Kiste (höchstens eine je Workout).
 * Je größer der Sprung gegenüber der bisherigen Bestleistung, desto besser die Kiste.
 * Nichts darin gibt XP. Der erste Satz einer Übung zählt nicht als Rekord.
 */
export const CHESTS = {
  tiers: {
    wood: { name: 'Holzkiste', from: 0, pulls: 1, weights: { shine: 0.45, cosmetic: 0.35, freeze: 0.2 } },
    silver: { name: 'Silberkiste', from: 0.02, pulls: 2, weights: { shine: 0.45, cosmetic: 0.4, freeze: 0.15 } },
    gold: { name: 'Goldkiste', from: 0.05, pulls: 3, weights: { shine: 0.4, cosmetic: 0.5, freeze: 0.1 } },
  },
  /** Der erste Zug einer Goldkiste ist immer ein neues Sammelstück, solange es eines gibt */
  goldFirstCosmetic: true,
} as const
export type ChestTier = keyof typeof CHESTS.tiers
export const CHEST_ORDER: readonly ChestTier[] = ['wood', 'silver', 'gold']

/**
 * Glücksleiste: Jeder Plan-Fortschritt füllt sie (nie Mehrtraining). Ist sie voll, kommt eine
 * garantierte Goldkiste, danach beginnt sie von vorn. So endet Pech nie endlos.
 */
export const LUCK = {
  goal: 15,
  /** So viel kosteten Glückskisten früher (Kisten ohne eigenen Eintrag) */
  oldGoal: 10,
  perPlannedWorkout: 1,
  /** Zusatzpunkte für eine Rekord-Kiste */
  perChest: { wood: 1, silver: 2, gold: 3 },
  /** Zusatzpunkt je früher erfüllter Draft-Karte (Karten gibt es nicht mehr, die Punkte bleiben) */
  perCard: 1,
} as const

/** Jackpot-Rad: bei diesen Leveln gibt es einmalig ein Sammelstück und eine Goldkiste. */
export const MILESTONES: readonly number[] = [25, 50, 75, 100]


/** Woher eine Kiste kommt (ohne Eintrag: Rekord). Anzeigetexte für Kisten-Seite und Zusammenfassung. */
export const CHEST_ORIGIN = {
  luck: { label: 'Glücksleiste voll', short: 'Glücksleiste', text: 'Deine Glücksleiste war voll: garantierter Fund' },
  milestone: { label: 'Meilenstein', short: 'Meilenstein', text: 'Jackpot für dein neues Level' },
  goal: { label: 'Ziel-Etappe', short: 'Ziel-Etappe', text: 'Etappe auf dem Weg zu deinem Ziel geschafft' },
  mini: { label: 'Mini-Boss besiegt', short: 'Mini-Boss', text: 'Die Wochenlast ist geschafft' },
  warden: { label: 'Wächterkiste', short: 'Wächter', text: 'Du hast einen Wächterblock zerschlagen' },
  mine: { label: 'Minenkiste', short: 'Minenkiste', text: 'Beim Abbauen in der Mine gefunden' },
  run: { label: 'Run geschafft', short: 'Run', text: 'Belohnung für deinen abgeschlossenen Run' },
  combo: { label: 'Kombo', short: 'Kombo', text: 'Genug Karten eines Typs in einer Run-Woche erfüllt' },
  spin: { label: 'Früherer Dreh', short: 'Früherer Dreh', text: 'Ein offener Dreh vom Glücksrad, jetzt als Kiste' },
} as const
export type ChestOrigin = keyof typeof CHEST_ORIGIN
