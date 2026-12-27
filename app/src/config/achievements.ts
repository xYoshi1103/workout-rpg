export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'
export type Metric =
  | 'workouts' | 'sets' | 'volumeKg' | 'km' | 'prs' | 'streakBest' | 'level' | 'quests' | 'bosses'
  | 'weeks' | 'exercises' | 'comebacks' | 'early' | 'night' | 'seasons' | 'finds' | 'prestige'

export interface AchievementDef {
  /** Geheim: bleibt bis zum Freischalten als "???" verborgen (und zählt nicht bei "Fast geschafft") */
  hidden?: boolean
  id: string
  name: string
  text: string
  metric: Metric
  threshold: number
  rarity: Rarity
}

export const RARITY_LABEL: Record<Rarity, string> = { common: 'Gewöhnlich', rare: 'Selten', epic: 'Episch', legendary: 'Legendär' }
export const RARITY_COLOR: Record<Rarity, string> = { common: '#dc9b63', rare: '#22d3ee', epic: '#a78bfa', legendary: '#ff8a3d' }

/** Reihen auf der Abzeichen-Seite, von oben nach unten. Geheime stehen in einer eigenen Reihe. */
export const FAMILIES: ReadonlyArray<{ metric: Metric; label: string }> = [
  { metric: 'workouts', label: 'Workouts' }, { metric: 'volumeKg', label: 'Bewegtes Gewicht' }, { metric: 'prs', label: 'Rekorde' },
  { metric: 'streakBest', label: 'Streak' }, { metric: 'level', label: 'Level' }, { metric: 'weeks', label: 'Trainingswochen' },
  { metric: 'sets', label: 'Arbeitssätze' }, { metric: 'km', label: 'Kilometer' }, { metric: 'quests', label: 'Quests' },
  { metric: 'bosses', label: 'Monats-Bosse' }, { metric: 'seasons', label: 'Saison-Bosse' }, { metric: 'exercises', label: 'Übungen' },
  { metric: 'finds', label: 'Funde' }, { metric: 'comebacks', label: 'Comeback' }, { metric: 'prestige', label: 'Prestige' },
]

const a = (id: string, name: string, text: string, metric: Metric, threshold: number, rarity: Rarity): AchievementDef => ({
  id, name, text, metric, threshold, rarity,
})

/**
 * Abzeichen. Alles rein datengetrieben: Schwellen hier ändern genügt.
 * Abzeichen geben bewusst keine XP, damit die Level-Kurve unberührt bleibt.
 * Dazwischen liegen genug kleine Meilensteine, damit alle paar Tage etwas winkt.
 */
export const ACHIEVEMENTS: AchievementDef[] = [
  a('w1', 'Erster Schritt', 'Dein erstes Workout abgeschlossen.', 'workouts', 1, 'common'),
  a('w10', 'Dranbleiber', '10 Workouts abgeschlossen.', 'workouts', 10, 'common'),
  a('w25', 'Gewohnheit', '25 Workouts abgeschlossen.', 'workouts', 25, 'common'),
  a('w50', 'Stammgast', '50 Workouts abgeschlossen.', 'workouts', 50, 'rare'),
  a('w100', 'Hundertschaft', '100 Workouts abgeschlossen.', 'workouts', 100, 'epic'),
  a('w250', 'Eisenveteran', '250 Workouts abgeschlossen.', 'workouts', 250, 'epic'),
  a('w500', 'Unerschütterlich', '500 Workouts abgeschlossen.', 'workouts', 500, 'legendary'),

  a('v5', 'Aufwärmrunde', '5 Tonnen Gesamtvolumen bewegt.', 'volumeKg', 5000, 'common'),
  a('v25', 'Kleinlaster', '25 Tonnen Gesamtvolumen bewegt.', 'volumeKg', 25000, 'common'),
  a('v100', 'Baggerfahrer', '100 Tonnen Gesamtvolumen bewegt.', 'volumeKg', 100000, 'rare'),
  a('v500', 'Kranführer', '500 Tonnen Gesamtvolumen bewegt.', 'volumeKg', 500000, 'epic'),
  a('v1000', 'Tausender', '1.000 Tonnen Gesamtvolumen bewegt.', 'volumeKg', 1000000, 'epic'),
  a('v5000', 'Bergversetzer', '5.000 Tonnen Gesamtvolumen bewegt.', 'volumeKg', 5000000, 'legendary'),

  a('s100', 'Satzmaschine', '100 Arbeitssätze geloggt.', 'sets', 100, 'common'),
  a('s1000', 'Tausendsassa', '1.000 Arbeitssätze geloggt.', 'sets', 1000, 'rare'),
  a('s5000', 'Endlosschleife', '5.000 Arbeitssätze geloggt.', 'sets', 5000, 'epic'),

  a('p1', 'Rekordjäger', 'Der erste persönliche Rekord.', 'prs', 1, 'common'),
  a('p10', 'Grenzgänger', '10 persönliche Rekorde.', 'prs', 10, 'common'),
  a('p25', 'Rekordhalter', '25 persönliche Rekorde.', 'prs', 25, 'rare'),
  a('p100', 'Rekordmaschine', '100 persönliche Rekorde.', 'prs', 100, 'epic'),
  a('p250', 'Rekordlegende', '250 persönliche Rekorde.', 'prs', 250, 'legendary'),

  a('st7', 'Eine Woche Feuer', '7 Tage Streak.', 'streakBest', 7, 'common'),
  a('st30', 'Monatsflamme', '30 Tage Streak.', 'streakBest', 30, 'rare'),
  a('st100', 'Dauerbrenner', '100 Tage Streak.', 'streakBest', 100, 'epic'),
  a('st365', 'Ewige Flamme', '365 Tage Streak.', 'streakBest', 365, 'legendary'),

  a('k10', 'Erste Meilen', '10 Kilometer gelaufen.', 'km', 10, 'common'),
  a('k50', 'Läufer', '50 Kilometer gelaufen.', 'km', 50, 'common'),
  a('k100', 'Hundert Kilometer', '100 Kilometer gelaufen.', 'km', 100, 'rare'),
  a('k500', 'Langstrecke', '500 Kilometer gelaufen.', 'km', 500, 'epic'),
  a('k1000', 'Ultraläufer', '1.000 Kilometer gelaufen.', 'km', 1000, 'legendary'),

  a('l5', 'Aufsteiger', 'Level 5 erreicht.', 'level', 5, 'common'),
  a('l10', 'Redstone-Weihe', 'Level 10 erreicht.', 'level', 10, 'common'),
  a('l25', 'Viertelhundert', 'Level 25 erreicht.', 'level', 25, 'rare'),
  a('l50', 'Halbzeit', 'Level 50 erreicht.', 'level', 50, 'epic'),
  a('l100', 'Am Gipfel', 'Level 100 erreicht.', 'level', 100, 'legendary'),

  a('q10', 'Questjäger', '10 Quests abgeschlossen.', 'quests', 10, 'common'),
  a('q50', 'Questmeister', '50 Quests abgeschlossen.', 'quests', 50, 'rare'),
  a('q250', 'Questlegende', '250 Quests abgeschlossen.', 'quests', 250, 'epic'),

  a('b1', 'Bossbezwinger', 'Deinen ersten Monats-Boss besiegt.', 'bosses', 1, 'rare'),
  a('b3', 'Drachentöter', '3 Monats-Bosse besiegt.', 'bosses', 3, 'epic'),
  a('b12', 'Jahresendgegner', '12 Monats-Bosse besiegt.', 'bosses', 12, 'legendary'),

  a('wk4', 'Ein Monat dabei', 'In 4 verschiedenen Wochen trainiert.', 'weeks', 4, 'common'),
  a('wk12', 'Quartalsathlet', 'In 12 verschiedenen Wochen trainiert.', 'weeks', 12, 'rare'),
  a('wk26', 'Halbjahresheld', 'In 26 verschiedenen Wochen trainiert.', 'weeks', 26, 'epic'),
  a('wk52', 'Ein ganzes Jahr', 'In 52 verschiedenen Wochen trainiert.', 'weeks', 52, 'legendary'),

  a('e10', 'Abwechslung', '10 verschiedene Übungen trainiert.', 'exercises', 10, 'common'),
  a('e25', 'Allrounder', '25 verschiedene Übungen trainiert.', 'exercises', 25, 'rare'),

  a('c1', 'Willkommen zurück', 'Nach einer Pause wieder eingestiegen.', 'comebacks', 1, 'rare'),

  a('sea1', 'Saisonsieger', 'Einen Saison-Boss besiegt.', 'seasons', 1, 'rare'),
  a('sea3', 'Seriensieger', '3 Saison-Bosse besiegt.', 'seasons', 3, 'epic'),
  a('sea6', 'Weltumsegler', '6 Saison-Bosse besiegt.', 'seasons', 6, 'legendary'),

  a('f1', 'Finderglück', 'Der erste Überraschungs-Fund.', 'finds', 1, 'common'),
  a('f10', 'Schatzsucher', '10 Überraschungs-Funde.', 'finds', 10, 'rare'),

  a('pre1', 'Neugeboren', 'Das erste Prestige gestartet.', 'prestige', 1, 'legendary'),
  a('pre3', 'Dreifach geschmiedet', '3 Prestige-Stufen erreicht.', 'prestige', 3, 'legendary'),

  // Geheime Abzeichen: schalten je ein geheimes Farbthema frei
  { ...a('x-early', 'Frühaufsteher', '5 Workouts, die vor 7 Uhr begonnen haben.', 'early', 5, 'rare'), hidden: true },
  { ...a('x-night', 'Nachteule', '5 Workouts, die nach 22 Uhr begonnen haben.', 'night', 5, 'rare'), hidden: true },
  { ...a('x-phoenix', 'Phönix', 'Dreimal nach einer Pause zurückgekehrt.', 'comebacks', 3, 'epic'), hidden: true },
]
