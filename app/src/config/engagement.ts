/**
 * MOTIVATION: Ziele, Meisterschaft, Glücksrad, Talente, Vergleiche.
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
  base: 5,
  perWorkingSet: 1,
  perRecord: 5,
  maxLevel: 50,
}

/** Ränge der Meisterschaft: ab dieser Stufe trägt die Übung den Namen. */
export const MASTERY_TIERS: ReadonlyArray<{ level: number; name: string }> = [
  { level: 5, name: 'Bronze' },
  { level: 10, name: 'Silber' },
  { level: 15, name: 'Gold' },
  { level: 20, name: 'Platin' },
  { level: 30, name: 'Diamant' },
  { level: 40, name: 'Meister' },
  { level: 50, name: 'Legende' },
]

/** Geist-Rennen: Vergleich mit deinem Satz von früher. */
export const GHOST = {
  /** So alt muss ein Satz mindestens sein, um "Vormonat" zu heißen (Tage) */
  monthDays: 21,
}

/**
 * Glücksrad. Es zahlt immer etwas aus. Kein Dreh kostet etwas, und es gibt nur Drehs
 * für Planerfüllung, Ziel-Etappen, Mini-Boss und Rekorde.
 */
export const WHEEL = {
  /** Chance auf ein Sammelstück (Rest: Freeze, dann Talentpunkt) */
  cosmeticShare: 0.35,
  freezeShare: 0.2,
  /** Spätestens der so-vielte Dreh ohne Sammelstück gibt eines */
  pity: 5,
  /** Felder des Rades im Uhrzeigersinn. c = Sammelstück, f = Freeze, t = Talentpunkt */
  segments: ['c', 't', 'f', 't', 'c', 't', 'f', 't', 'c', 't'] as const,
}

/** Wofür es einen Dreh gibt. Jeder Anlass nur einmal. */
export const SPIN_SOURCES = {
  workout: 'Geplantes Workout',
  mini: 'Mini-Boss besiegt',
  goal: 'Ziel-Etappe',
  /** Nur noch für alte Einträge (die Reise gibt es nicht mehr) */
  region: 'Früherer Dreh',
  pr: 'Rekord (Talent Doppel-Dreh)',
  milestone: 'Meilenstein-Jackpot',
} as const
export type SpinSource = keyof typeof SPIN_SOURCES

/** Talentpunkte: 1 je so viele Level, dazu Treffer vom Glücksrad. */
export const TALENT_POINTS = { levelsPerPoint: 5 }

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
 * Rekord-Truhen. Ein geplantes Workout mit echtem Rekord gibt eine Truhe (höchstens eine je Workout).
 * Je größer der Sprung gegenüber der bisherigen Bestleistung, desto besser die Truhe.
 * Nichts darin gibt XP. Der erste Satz einer Übung zählt nicht als Rekord.
 */
export const CHESTS = {
  tiers: {
    wood: { name: 'Holztruhe', from: 0, pulls: 1, weights: { shine: 0.45, cosmetic: 0.35, freeze: 0.2 } },
    silver: { name: 'Silbertruhe', from: 0.02, pulls: 2, weights: { shine: 0.45, cosmetic: 0.4, freeze: 0.15 } },
    gold: { name: 'Goldtruhe', from: 0.05, pulls: 3, weights: { shine: 0.4, cosmetic: 0.5, freeze: 0.1 } },
  },
  /** Der erste Zug einer Goldtruhe ist immer ein neues Sammelstück, solange es eines gibt */
  goldFirstCosmetic: true,
} as const
export type ChestTier = keyof typeof CHESTS.tiers
export const CHEST_ORDER: readonly ChestTier[] = ['wood', 'silver', 'gold']

/**
 * Glücksleiste: Jeder Plan-Fortschritt füllt sie (nie Mehrtraining). Ist sie voll, kommt eine
 * garantierte Goldtruhe, danach beginnt sie von vorn. So endet Pech nie endlos.
 */
export const LUCK = {
  goal: 10,
  perPlannedWorkout: 1,
  /** Zusatzpunkte für eine Rekord-Truhe */
  perChest: { wood: 1, silver: 2, gold: 3 },
  /** Zusatzpunkt, wenn die gewählte Draft-Karte in einem Plan-Workout erfüllt wurde */
  perCard: 1,
} as const

/** Jackpot-Rad: bei diesen Leveln gibt es einmalig ein Sammelstück und eine Goldtruhe. */
export const MILESTONES: readonly number[] = [25, 50, 75, 100]
