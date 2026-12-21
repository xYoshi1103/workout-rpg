/**
 * SAISONS
 * -------
 * Jede Saison dauert SEASON.weeks Wochen (config/balance.ts). Nach der letzten beginnt
 * die Liste von vorn ("Runde 2"), dann gibt es statt schon vorhandener Stücke Funde.
 * Neue Saison = neuer Eintrag am ENDE der Liste plus Theme, Titel und Emblem
 * mit derselben Kennung in config/rewards.ts. Reihenfolge nie ändern.
 */
export type SeasonQuestType = 'volume' | 'km' | 'records' | 'mobility' | 'variety' | 'fullWeeks' | 'daily'

export interface SeasonDef {
  id: string
  name: string
  tagline: string
  color: string
  boss: string
  quests: [SeasonQuestType, SeasonQuestType, SeasonQuestType]
}

export const SEASONS: SeasonDef[] = [
  { id: 'frost', name: 'Frostschmiede', tagline: 'Kaltes Eisen, warme Hände.', color: '#7fd8ff', boss: 'Der Frostriese', quests: ['fullWeeks', 'variety', 'volume'] },
  { id: 'ember', name: 'Glutkern', tagline: 'Aus Funken wird Feuer.', color: '#ff9d5c', boss: 'Der Aschefürst', quests: ['daily', 'mobility', 'records'] },
  { id: 'storm', name: 'Sturmfront', tagline: 'Bleib stehen, wenn es windig wird.', color: '#8fb4ff', boss: 'Die Gewitterkönigin', quests: ['km', 'fullWeeks', 'mobility'] },
  { id: 'deep', name: 'Tiefsee', tagline: 'Ruhig atmen, tief tauchen.', color: '#3fe0c5', boss: 'Der Leviathan', quests: ['mobility', 'volume', 'daily'] },
  { id: 'dune', name: 'Wüstensonne', tagline: 'Schritt für Schritt durch den Sand.', color: '#ffcf5a', boss: 'Der Sandkoloss', quests: ['fullWeeks', 'records', 'variety'] },
  { id: 'star', name: 'Sternennacht', tagline: 'Greif nach oben.', color: '#c79bff', boss: 'Der Sternenschlucker', quests: ['volume', 'daily', 'km'] },
]

/** Belohnungen auf dem Saison-Pfad: Stufe -> Art. Stufe 10 = Boss besiegt. */
export const SEASON_PATH: ReadonlyArray<{ stage: number; reward: 'title' | 'emblem' | 'theme' | 'drop' | 'badge' }> = [
  { stage: 2, reward: 'title' },
  { stage: 4, reward: 'emblem' },
  { stage: 6, reward: 'theme' },
  { stage: 8, reward: 'drop' },
  { stage: 10, reward: 'badge' },
]
