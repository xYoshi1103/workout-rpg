/**
 * BELOHNUNGEN
 * -----------
 * Alles, was man sich durch Ränge und Abzeichen freispielt. Gibt bewusst keine XP,
 * damit die Level-Kurve unberührt bleibt, und verlangt nie mehr Training als geplant.
 */

/** Freischalt-Bedingung: Rang (Index in RANKS, 0 = Start) oder Abzeichen-ID. Leer = von Anfang an. */
export type Unlock = { rank: number } | { achievement: string } | null

export interface ThemeDef {
  id: string
  name: string
  /** Akzentfarbe, ersetzt das Limettengrün */
  color: string
  unlock: Unlock
  /** Bei geheimen Themes erst nach dem Freischalten sichtbar */
  secret?: boolean
}

export const THEMES: ThemeDef[] = [
  { id: 'lime', name: 'Limette', color: '#c6ff3d', unlock: null },
  { id: 'cyan', name: 'Stahlblau', color: '#22d3ee', unlock: { rank: 1 } },
  { id: 'violet', name: 'Amethyst', color: '#a78bfa', unlock: { rank: 2 } },
  { id: 'orange', name: 'Glut', color: '#ff8a3d', unlock: { rank: 3 } },
  { id: 'pink', name: 'Rubin', color: '#ff4d7d', unlock: { rank: 4 } },
  { id: 'gold', name: 'Gold', color: '#ffd84d', unlock: { rank: 6 } },
  { id: 'mint', name: 'Polarlicht', color: '#4dffc3', unlock: { rank: 7 } },
  { id: 'neon', name: 'Neon', color: '#ff7bff', unlock: { rank: 8 } },
  { id: 'dawn', name: 'Morgenrot', color: '#ffb36b', unlock: { achievement: 'x-early' }, secret: true },
  { id: 'midnight', name: 'Mitternacht', color: '#8fa8ff', unlock: { achievement: 'x-night' }, secret: true },
  { id: 'phoenix', name: 'Phönix', color: '#ff5a36', unlock: { achievement: 'x-phoenix' }, secret: true },
]

/** Titel zum Auswählen: jeder erreichte Rang plus jedes freigeschaltete Abzeichen ab dieser Seltenheit. */
export const TITLE_MIN_RARITY = 'rare' as const

/**
 * Zusätzliche Freeze-Plätze. Wirken auf Start-Vorrat und Höchstzahl.
 * Ein Freeze fängt eine verpasste Einheit ab, er verlangt nie zusätzliches Training.
 */
export const FREEZE_REWARDS: ReadonlyArray<{ rank: number }> = [{ rank: 2 }, { rank: 5 }, { rank: 8 }]

/**
 * Funktionen, die mit der Zeit freigespielt werden (Level). `live` = schon eingebaut.
 * Übungen austauschen und Pläne anpassen ist von Anfang an frei, nur das Anlegen eigener Übungen wartet bis Level 5.
 */
export const FEATURE_UNLOCKS: ReadonlyArray<{ id: string; name: string; text: string; level: number; live?: boolean }> = [
  { id: 'custom-exercises', name: 'Eigene Übungen', text: 'Eigene Übungen anlegen und bearbeiten.', level: 5, live: true },
  { id: 'weekly-review', name: 'Wochenrückblick', text: 'Rückblick auf deine Woche mit Highlights.', level: 10 },
  { id: 'monthly-review', name: 'Monatsrückblick', text: 'Auswertung des Monats samt Boss-Bilanz.', level: 15 },
  { id: 'seasons', name: 'Saisons', text: 'Saisonziele mit eigenen Abzeichen.', level: 25 },
  { id: 'year-review', name: 'Jahresrückblick', text: 'Dein Jahr als teilbare Karte.', level: 50 },
  { id: 'prestige', name: 'Prestige', text: 'Neustart mit Ehrenabzeichen ab Level 100.', level: 100 },
]
