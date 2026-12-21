/**
 * BELOHNUNGEN
 * -----------
 * Alles, was man sich freispielt. Gibt bewusst keine XP, damit die Level-Kurve
 * unberührt bleibt, und verlangt nie mehr Training als geplant.
 */

/**
 * Freischalt-Bedingung: Rang (Index in RANKS), Abzeichen, Prestige-Stufe oder Sammelstück.
 * Sammelstücke mit from 'Fund' landen automatisch im Topf der Überraschungs-Funde.
 * null = von Anfang an.
 */
export type Unlock = { rank: number } | { achievement: string } | { prestige: number } | { item: string; from: string } | null

interface Def {
  id: string
  name: string
  unlock: Unlock
  /** Erst nach dem Freischalten sichtbar */
  secret?: boolean
}
export interface ThemeDef extends Def {
  /** Akzentfarbe, ersetzt das Limettengrün */
  color: string
}
export interface EmblemDef extends Def {
  /** SVG-Pfad(e) in einem 24er-Raster, gezeichnet als Linie */
  path: string
}
export interface EffectDef extends Def {
  colors: string[]
}

const found = (item: string): Unlock => ({ item, from: 'Fund' })
const season = (item: string, name: string): Unlock => ({ item, from: `Saison ${name}` })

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
  { id: 'frost', name: 'Frost', color: '#7fd8ff', unlock: season('theme:frost', 'Frostschmiede') },
  { id: 'ember', name: 'Asche', color: '#ff9d5c', unlock: season('theme:ember', 'Glutkern') },
  { id: 'storm', name: 'Sturm', color: '#8fb4ff', unlock: season('theme:storm', 'Sturmfront') },
  { id: 'deep', name: 'Tiefsee', color: '#3fe0c5', unlock: season('theme:deep', 'Tiefsee') },
  { id: 'dune', name: 'Düne', color: '#ffcf5a', unlock: season('theme:dune', 'Wüstensonne') },
  { id: 'star', name: 'Nebula', color: '#c79bff', unlock: season('theme:star', 'Sternennacht') },
  { id: 'peach', name: 'Pfirsich', color: '#ffad99', unlock: found('theme:peach') },
  { id: 'apple', name: 'Apfelgrün', color: '#7dff7a', unlock: found('theme:apple') },
  { id: 'platinum', name: 'Platin', color: '#e8ecff', unlock: { prestige: 1 } },
]

/** Titel zum Auswählen: jeder erreichte Rang, jedes Abzeichen ab dieser Seltenheit und die Liste EXTRA_TITLES. */
export const TITLE_MIN_RARITY = 'rare' as const

export const EXTRA_TITLES: Def[] = [
  { id: 'frost', name: 'Frostgeborener', unlock: season('title:frost', 'Frostschmiede') },
  { id: 'ember', name: 'Gluthüter', unlock: season('title:ember', 'Glutkern') },
  { id: 'storm', name: 'Sturmreiter', unlock: season('title:storm', 'Sturmfront') },
  { id: 'deep', name: 'Tiefentaucher', unlock: season('title:deep', 'Tiefsee') },
  { id: 'dune', name: 'Dünenläufer', unlock: season('title:dune', 'Wüstensonne') },
  { id: 'star', name: 'Sternenfänger', unlock: season('title:star', 'Sternennacht') },
  { id: 'lucky', name: 'Glückspilz', unlock: found('title:lucky') },
  { id: 'chalk', name: 'Kreidekönig', unlock: found('title:chalk') },
  { id: 'rack', name: 'Rackräuber', unlock: found('title:rack') },
  { id: 'rest', name: 'Pausenprofi', unlock: found('title:rest') },
  { id: 'p1', name: 'Wiedergeboren', unlock: { prestige: 1 } },
  { id: 'p2', name: 'Unsterblich', unlock: { prestige: 2 } },
  { id: 'p3', name: 'Zeitlos', unlock: { prestige: 3 } },
  { id: 'p4', name: 'Mythos', unlock: { prestige: 4 } },
  { id: 'p5', name: 'Ursprung', unlock: { prestige: 5 } },
]

/** Embleme stehen im Level-Ring auf dem Dashboard. */
export const EMBLEMS: EmblemDef[] = [
  { id: 'dumbbell', name: 'Hantel', path: 'M7 12h10M4 9v6M7 7v10M17 7v10M20 9v6', unlock: null },
  { id: 'bolt', name: 'Blitz', path: 'M13 3 5 14h6l-1 7 8-11h-6z', unlock: { rank: 1 } },
  { id: 'shield', name: 'Schild', path: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z', unlock: { rank: 3 } },
  { id: 'crown', name: 'Krone', path: 'M4 18h16M4 15 3 7l5 4 4-6 4 6 5-4-1 8z', unlock: { rank: 6 } },
  { id: 'frost', name: 'Eiskristall', path: 'M12 3v18M4 7.5l16 9M20 7.5l-16 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5', unlock: season('emblem:frost', 'Frostschmiede') },
  { id: 'ember', name: 'Glutfunke', path: 'M12 3c1 4-4 6-4 11a4 4 0 0 0 8 0c0-2-1-3-2-4 0 2-1 3-2 3 1-4 1-7 0-10z', unlock: season('emblem:ember', 'Glutkern') },
  { id: 'storm', name: 'Wirbel', path: 'M4 8h11a3 3 0 1 0-3-3M4 12h15a2.5 2.5 0 1 1-2.5 2.5M4 16h8a2.5 2.5 0 1 1-2.5 2.5', unlock: season('emblem:storm', 'Sturmfront') },
  { id: 'deep', name: 'Welle', path: 'M3 9c3-4 6-4 9 0s6 4 9 0M3 16c3-4 6-4 9 0s6 4 9 0', unlock: season('emblem:deep', 'Tiefsee') },
  { id: 'dune', name: 'Sonne', path: 'M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', unlock: season('emblem:dune', 'Wüstensonne') },
  { id: 'star', name: 'Stern', path: 'M12 3l2.7 6 6.3.6-4.8 4.2 1.5 6.4L12 16.8l-5.7 3.4 1.5-6.4L3 9.6 9.3 9z', unlock: season('emblem:star', 'Sternennacht') },
  { id: 'peak', name: 'Gipfel', path: 'M2 20 9 7l4 7 2-3 7 9zM7 11l2 2 2-2', unlock: found('emblem:peak') },
  { id: 'heart', name: 'Herz', path: 'M12 20C6 16 3 12.500 3 9a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 3.500-3 7-9 11z', unlock: found('emblem:heart') },
  { id: 'gem', name: 'Diamant', path: 'M7 4h10l4 6-9 11L3 10zM3 10h18M9 10l3 11 3-11', unlock: found('emblem:gem') },
  { id: 'infinity', name: 'Unendlich', path: 'M12 12c-2-3-4-4-6-4a4 4 0 0 0 0 8c2 0 4-1 6-4s4-4 6-4a4 4 0 0 1 0 8c-2 0-4-1-6-4z', unlock: { prestige: 1 } },
]

/** Konfetti der Rekord- und Level-Animation. */
export const EFFECTS: EffectDef[] = [
  { id: 'classic', name: 'Bunt', colors: ['#c6ff3d', '#22d3ee', '#a78bfa', '#ff8a3d', '#ff4d7d'], unlock: null },
  { id: 'gold', name: 'Goldregen', colors: ['#ffd84d', '#ffb300', '#fff2b0'], unlock: { rank: 2 } },
  { id: 'ice', name: 'Eissplitter', colors: ['#7fd8ff', '#ffffff', '#22d3ee'], unlock: found('effect:ice') },
  { id: 'lava', name: 'Lava', colors: ['#ff5a36', '#ff8a3d', '#ffd84d'], unlock: found('effect:lava') },
  { id: 'candy', name: 'Bonbon', colors: ['#ff7bff', '#8fb4ff', '#ffffff'], unlock: found('effect:candy') },
  { id: 'galaxy', name: 'Galaxie', colors: ['#a78bfa', '#ffffff', '#4dffc3', '#ff7bff'], unlock: { prestige: 1 } },
]

/** Ausrüstung: reine Optik für deinen Helden, ausschließlich Funde. */
export const GEAR_SLOTS = [
  { id: 'head', name: 'Kopf' },
  { id: 'weapon', name: 'Waffe' },
  { id: 'body', name: 'Rüstung' },
  { id: 'charm', name: 'Amulett' },
] as const
export type GearSlot = (typeof GEAR_SLOTS)[number]['id']

export interface GearDef extends Def {
  slot: GearSlot
  /** 1 = gewöhnlich, 2 = selten, 3 = legendär */
  tier: 1 | 2 | 3
  path: string
}

export const GEAR: GearDef[] = [
  { id: 'cap', name: 'Schweißband', slot: 'head', tier: 1, path: 'M4 11a8 8 0 0 1 16 0v2H4zM4 15h16', unlock: found('gear:cap') },
  { id: 'helm', name: 'Eisenhelm', slot: 'head', tier: 2, path: 'M4 14a8 8 0 0 1 16 0v4H4zM12 6v12M4 14h16', unlock: found('gear:helm') },
  { id: 'crownx', name: 'Titanenkrone', slot: 'head', tier: 3, path: 'M3 17h18M3 14 2 6l5 4 5-6 5 6 5-4-1 8z', unlock: found('gear:crownx') },
  { id: 'bar', name: 'Übungsstange', slot: 'weapon', tier: 1, path: 'M3 12h18M6 8v8M18 8v8', unlock: found('gear:bar') },
  { id: 'hammer', name: 'Schmiedehammer', slot: 'weapon', tier: 2, path: 'M5 6h10v5H5zM15 8.500h4M10 11v9', unlock: found('gear:hammer') },
  { id: 'blade', name: 'Sternenklinge', slot: 'weapon', tier: 3, path: 'M19 3 9 13l-2-2L17 1zM7 13l-4 4 2 2 4-4M9 13l2 2', unlock: found('gear:blade') },
  { id: 'shirt', name: 'Trainingsshirt', slot: 'body', tier: 1, path: 'M8 4 3 7l2 4 3-1v10h8V10l3 1 2-4-5-3a4 4 0 0 1-8 0z', unlock: found('gear:shirt') },
  { id: 'mail', name: 'Kettenhemd', slot: 'body', tier: 2, path: 'M6 5h12l2 4-3 2v9H7v-9L4 9zM9 12h6M9 15h6', unlock: found('gear:mail') },
  { id: 'aegis', name: 'Aegis der Ausdauer', slot: 'body', tier: 3, path: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 8v8M8 12h8', unlock: found('gear:aegis') },
  { id: 'coin', name: 'Glücksmünze', slot: 'charm', tier: 1, path: 'M12 12m-8 0a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 8v8M9.500 10h4a1.500 1.500 0 0 1 0 3h-3a1.500 1.500 0 0 0 0 3h4', unlock: found('gear:coin') },
  { id: 'rune', name: 'Runenstein', slot: 'charm', tier: 2, path: 'M12 3l6 5v8l-6 5-6-5V8zM9 10l6 4M15 10l-6 4', unlock: found('gear:rune') },
  { id: 'orb', name: 'Herz des Berges', slot: 'charm', tier: 3, path: 'M12 12m-4 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', unlock: found('gear:orb') },
]

/**
 * Zusätzliche Freeze-Plätze. Wirken auf Start-Vorrat und Höchstzahl.
 * Ein Freeze fängt eine verpasste Einheit ab, er verlangt nie zusätzliches Training.
 */
export const FREEZE_REWARDS: ReadonlyArray<{ rank: number }> = [{ rank: 2 }, { rank: 5 }, { rank: 8 }]

/**
 * Funktionen, die mit der Zeit freigespielt werden (Level). Nach dem ersten Prestige bleiben alle offen.
 * Übungen austauschen und Pläne anpassen ist von Anfang an frei, nur das Anlegen eigener Übungen wartet bis Level 5.
 */
export const FEATURE_UNLOCKS = [
  { id: 'seasons', name: 'Saisons', text: 'Saison-Boss, Saison-Quests und Sammelstücke.', level: 3 },
  { id: 'custom-exercises', name: 'Eigene Übungen', text: 'Eigene Übungen anlegen und bearbeiten.', level: 5 },
  { id: 'weekly-review', name: 'Wochenrückblick', text: 'Deine Woche als kleine Show.', level: 7 },
  { id: 'monthly-review', name: 'Monatsrückblick', text: 'Der Monat im Vergleich zum Vormonat.', level: 12 },
  { id: 'year-review', name: 'Jahresrückblick', text: 'Dein Jahr als teilbare Karte.', level: 30 },
  { id: 'prestige', name: 'Prestige', text: 'Freiwilliger Neustart mit dauerhaftem Bonus.', level: 100 },
] as const
export type FeatureId = (typeof FEATURE_UNLOCKS)[number]['id']
