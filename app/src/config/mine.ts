/**
 * DIE MINE: das Hauptspiel. Arbeitssätze und Kilometer bringen Erz, Erz bringt Geld, Geld bringt Ausbauten.
 * Alle Zahlen stehen hier. mine.test.ts prüft mit einer Simulation, ob die Meilensteine noch stimmen
 * (1 Mio. nach etwa drei Wochen, 1 Mrd. nach etwa eineinhalb Monaten, 1 Trillion nach etwa vier Monaten).
 * Nichts hier gibt XP. Mehrtraining über den Plan bringt kein Erz, und Geld geht nie verloren.
 */
export const MINE = {
  /** Erz je Arbeitssatz (bei 4 Trainingstagen, wird je Rhythmus skaliert) */
  orePerSet: 10,
  /** So viele Sätze ist ein Kilometer Laufen wert */
  setsPerKm: 3,
  /** Ab so vielen Sätzen je Workout kommt nichts mehr dazu */
  maxSets: 24,
  /** Schwankung je Satz (± Anteil) */
  jitter: 0.2,
  /** Rekord: Goldader, dieser Satz bringt so viel mehr */
  veinMult: 10,
  /** Ziel vom letzten Mal geschafft: so viel mehr Erz für diesen Satz, je Übung einmal */
  goalBonus: 0.5,
  /** Höchstens so viele Goldadern je Workout (je Übung eine) */
  maxVeins: 2,
  /** Jede erfüllte Planwoche erhöht den Verkaufspreis dauerhaft um diesen Anteil */
  weekBonus: 0.05,
  /** Ruhetage: Anteil der letzten Ausbeute je Tag ohne Training */
  restShare: 0.06,
  /** So viele Ruhetage sammeln sich höchstens an */
  maxRestDays: 3,
  /** Chance auf eine Minenkiste nach einem Plan-Workout */
  chestChance: 0.08,
  /** Wahrscheinlichkeiten: aktuelle Schicht, eine darüber, zwei darüber */
  layerWeights: [0.6, 0.28, 0.12],
  /** Obergrenze, damit die Zahl darstellbar bleibt */
  maxMoney: 1e300,
} as const

/**
 * RIESENBLOCK: Jeder Satz, der Erz bringt, ist auch ein Schlag auf den Block. Nach `hits` Schlägen
 * zerbricht er und gibt zusätzlich Erz der aktuellen Schicht frei. Angefangene Schläge bleiben liegen.
 */
export const BLOCK = {
  /** Schläge bis zum Bruch, etwa eineinhalb Workouts */
  hits: 24,
  /** Zugabe beim Bruch: so viel Anteil an dem Erz, das diese Sätze selbst gebracht haben */
  share: 0.2,
  /** Jeder so vielte Block ist ein Wächter und bringt eine Silberkiste */
  wardenEvery: 10,
} as const

/**
 * SCHMELZEN: Mit dem Schmelzofen wird jedes Erz außer Kohle beim Verkauf zum Barren oder Block.
 * Kohle ist der Brennstoff. Beheizte Ware bringt mehr Geld, ohne Kohle geht aber nichts verloren.
 */
export const SMELT = {
  /** So viele Erze schmilzt ein Stück Kohle (wie in Minecraft) */
  oresPerCoal: 8,
  /** Aufpreis für beheizte Ware */
  bonus: 0.25,
  /** Tief unten gibt es keine Kohleschicht mehr. Mit Ofen findet dann ein Satz mit dieser Chance ... */
  coalChance: 0.3,
  /** ... zusätzlich Kohle, so viel Anteil an der Erzmenge des Satzes */
  coalShare: 0.4,
} as const


export interface Ore {
  id: string
  name: string
  /** Was der Schmelzofen daraus macht. Kohle hat keins, sie ist der Brennstoff. */
  product?: string
  /** Verkaufspreis je Stück vor allen Boni */
  price: number
  /** Nötiges Level für diese Schicht */
  level: number
  /** Baukosten des Stollens bis hierher */
  cost: number
  /** hell, Grundton, dunkel, Leuchten */
  colors: [string, string, string, string]
}

const LAYERS: ReadonlyArray<Omit<Ore, 'price' | 'cost'>> = [
  { id: 'kohle', name: 'Kohle', level: 1, colors: ['#7d869c', '#363c4d', '#12151f', '#8d9bc4'] },
  { id: 'kupfer', name: 'Kupfer', product: 'Kupferbarren', level: 2, colors: ['#ffc59a', '#e07a45', '#7c3216', '#ff9a5c'] },
  { id: 'eisen', name: 'Eisen', product: 'Eisenbarren', level: 4, colors: ['#fff1e2', '#d8b295', '#7d5d49', '#ffe0c4'] },
  { id: 'gold', name: 'Gold', product: 'Goldbarren', level: 7, colors: ['#fff6b0', '#ffc928', '#a35f00', '#ffd84d'] },
  { id: 'redstone', name: 'Redstone', product: 'Redstoneblock', level: 10, colors: ['#ff9c9c', '#f01f2e', '#6d0210', '#ff3b3b'] },
  { id: 'lapis', name: 'Lapislazuli', product: 'Lapisblock', level: 14, colors: ['#9fc0ff', '#2a5cf0', '#0c1f78', '#4a7dff'] },
  { id: 'smaragd', name: 'Smaragd', product: 'Smaragdblock', level: 18, colors: ['#c4ffd9', '#17d865', '#04602c', '#2dff86'] },
  { id: 'diamant', name: 'Diamant', product: 'Diamantblock', level: 23, colors: ['#eaffff', '#3fe6ea', '#0c7486', '#5ff5ff'] },
  { id: 'netherit', name: 'Netherit', product: 'Netheritbarren', level: 28, colors: ['#c9a896', '#5b4a4c', '#1f1719', '#ff7a4d'] },
  { id: 'sternchenerz', name: 'Sternchenerz', product: 'Sternchenblock', level: 34, colors: ['#fffce0', '#ffe14d', '#c77a00', '#fff38a'] },
  { id: 'mondquarz', name: 'Mondquarz', product: 'Mondquarzblock', level: 40, colors: ['#ffffff', '#c6cdfb', '#5e68ad', '#dfe4ff'] },
  { id: 'glutherz', name: 'Glutherz', product: 'Glutherzblock', level: 46, colors: ['#fff0a8', '#ff6a1f', '#7d0f00', '#ff8a3d'] },
  { id: 'leerenkristall', name: 'Leerenkristall', product: 'Leerenkristallblock', level: 52, colors: ['#e8c4ff', '#8a2be8', '#2a0a5e', '#b45cff'] },
  { id: 'kometenstahl', name: 'Kometenstahl', product: 'Kometenstahlbarren', level: 59, colors: ['#d8f7ff', '#4c93b8', '#122f4a', '#6fe0ff'] },
  { id: 'drachenglas', name: 'Drachenglas', product: 'Drachenglasblock', level: 66, colors: ['#ffc4f1', '#e022a8', '#560740', '#ff4fd0'] },
  { id: 'zeitsplitter', name: 'Zeitsplitter', product: 'Zeitsplitterblock', level: 73, colors: ['#dcfff3', '#1fcfa0', '#07503f', '#4dffcf'] },
  { id: 'schwarzlicht', name: 'Schwarzlicht', product: 'Schwarzlichtblock', level: 80, colors: ['#b9a2ff', '#3b1a9e', '#07031c', '#7a4dff'] },
  { id: 'sonnenkern', name: 'Sonnenkern', product: 'Sonnenkernblock', level: 87, colors: ['#ffffff', '#ffd21f', '#d94800', '#ffe14d'] },
  { id: 'urknallerz', name: 'Urknallerz', product: 'Urknallblock', level: 94, colors: ['#ffffff', '#ff6bd6', '#4b1ad1', '#ff9cf0'] },
  { id: 'unendlichkeit', name: 'Unendlichkeitserz', product: 'Unendlichkeitsblock', level: 100, colors: ['#ffffff', '#7dfff0', '#6a3cff', '#b9fff6'] },
]

const nice = (x: number) => {
  const p = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 1)
  return Math.round(x / p) * p
}

/** Preis steigt je Schicht um diesen Faktor, Baukosten entsprechend stärker. */
export const LAYER_GROWTH = { basePrice: 7, price: 2.3, baseCost: 2500, cost: 12 }

export const ORES: readonly Ore[] = LAYERS.map((l, i) => ({
  ...l,
  price: nice(LAYER_GROWTH.basePrice * LAYER_GROWTH.price ** i),
  cost: i === 0 ? 0 : nice(LAYER_GROWTH.baseCost * LAYER_GROWTH.cost ** (i - 1)),
}))
export const ORE_BY_ID: Record<string, Ore> = Object.fromEntries(ORES.map((o) => [o.id, o]))

/**
 * Ausbauten ohne Ende. Jede Stufe bringt etwas, bei bestimmten Stufen springt die Wirkung.
 * `erz` = mehr Erz je Satz, `preis` = höherer Verkaufspreis. Alle Wirkungen malnehmen sich.
 * Ein Ausbau erscheint, sobald der davor Stufe UPGRADE.unlockAt hat.
 */
export const UPGRADE = {
  /** Zuwachs je Stufe (Anteil der Grundwirkung) */
  step: 0.1,
  /** Kosten je Stufe steigen um diesen Faktor */
  growth: 1.6,
  unlockAt: 5,
  /** Sprünge: ab dieser Stufe wirkt der Ausbau so viel stärker */
  jumps: [[10, 2], [25, 2], [50, 3], [100, 3]] as ReadonlyArray<readonly [number, number]>,
  /** Danach alle so viele Stufen ein Sprung mit diesem Faktor */
  every: 100,
  everyMult: 3,
} as const

export type UpgradeKind = 'erz' | 'preis'
export interface Upgrade {
  id: string
  label: string
  kind: UpgradeKind
  /** Was er tut, höchstens etwa 30 Zeichen */
  text: string
  cost: number
}
export const UPGRADES: readonly Upgrade[] = [
  { id: 'pick', label: 'Spitzhacke', kind: 'erz', text: 'Mehr Erz je Satz', cost: 120 },
  { id: 'cart', label: 'Lore', kind: 'preis', text: 'Besserer Preis', cost: 400 },
  { id: 'ofen', label: 'Schmelzofen', kind: 'preis', text: 'Schmilzt Erz, heizt mit Kohle', cost: 3000 },
  { id: 'bohrer', label: 'Bohrer', kind: 'erz', text: 'Bohrt fleißig mit', cost: 1.5e5 },
  { id: 'haendler', label: 'Händler', kind: 'preis', text: 'Zahlt dir mehr', cost: 4e7 },
  { id: 'golem', label: 'Golem', kind: 'erz', text: 'Trägt Erz raus', cost: 4e10 },
  { id: 'tnt', label: 'TNT', kind: 'erz', text: 'Sprengt mehr Erz frei', cost: 1e14 },
  { id: 'zauber', label: 'Zaubertisch', kind: 'erz', text: 'Glück für deine Erze', cost: 2e18 },
  { id: 'feuer', label: 'Leuchtfeuer', kind: 'preis', text: 'Lockt reiche Käufer an', cost: 4e22 },
  { id: 'truhe', label: 'Endertruhe', kind: 'preis', text: 'Liefert in jede Welt', cost: 5e27 },
  { id: 'drache', label: 'Enderdrache', kind: 'erz', text: 'Brennt ganze Adern frei', cost: 5e34 },
  { id: 'loch', label: 'Schwarzes Loch', kind: 'erz', text: 'Zieht Erz aus dem All', cost: 1e40 },
]
export const UPGRADE_BY_ID: Record<string, Upgrade> = Object.fromEntries(UPGRADES.map((u) => [u.id, u]))

/** Material je Sprung: Name und Farben (hell, Grundton, dunkel, Leuchten) */
export const MATERIALS: ReadonlyArray<{ from: number; name: string; colors: [string, string, string, string] }> = [
  { from: 0, name: 'Holz', colors: ['#eebd80', '#b57a40', '#5e3816', '#d99a5b'] },
  { from: 10, name: 'Eisen', colors: ['#ffffff', '#c3ccdd', '#5f6a82', '#c9d6f2'] },
  { from: 25, name: 'Gold', colors: ['#fff6b0', '#ffc928', '#a35f00', '#ffd84d'] },
  { from: 50, name: 'Diamant', colors: ['#dcffff', '#3fe0e4', '#0c7486', '#5ff5ff'] },
  { from: 100, name: 'Netherit', colors: ['#c4a9b0', '#5f4d58', '#241a24', '#ff8a5c'] },
  { from: 200, name: 'Drachenglas', colors: ['#ffd0f5', '#d432c0', '#4e0a5c', '#ff6fe0'] },
]

/* ---------- Schätze aus Kisten ---------- */

export type TreasureRarity = 'selten' | 'episch' | 'legendaer' | 'mythisch'

export const TREASURE_RARITY: Record<TreasureRarity, {
  label: string
  color: string
  /** Hellster Ton für Lichtstrahlen und Funken */
  light: string
  /** Verkaufswert in "Ausbeuten" (Wert deines letzten Workouts) */
  hauls: number
  /** Behalten: so viel höher ist der Verkaufspreis dauerhaft */
  bonus: number
  /** true = wirkt immer voll (malnehmen), false = zählt mit den anderen zusammen */
  full: boolean
}> = {
  selten: { label: 'Gewöhnlich', color: '#7fa8ff', light: '#dbe6ff', hauls: 0.3, bonus: 0.02, full: false },
  episch: { label: 'Episch', color: '#a96bff', light: '#e6d6ff', hauls: 0.7, bonus: 0.05, full: false },
  legendaer: { label: 'Legendär', color: '#ffb52e', light: '#fff0c2', hauls: 2, bonus: 0.12, full: true },
  mythisch: { label: 'Mythisch', color: '#ff4d8d', light: '#ffd6e6', hauls: 5, bonus: 0.3, full: true },
}

/** Chancen je Kiste */
export const TREASURE_ODDS: Record<'wood' | 'silver' | 'gold', Record<TreasureRarity, number>> = {
  wood: { selten: 0.8, episch: 0.171, legendaer: 0.027, mythisch: 0.002 },
  silver: { selten: 0.6, episch: 0.332, legendaer: 0.06, mythisch: 0.008 },
  gold: { selten: 0, episch: 0.78, legendaer: 0.18, mythisch: 0.04 },
}

/** Doppelte behaltene Schätze werden zu Sternen: jeder weitere bringt mehr als der vorige. */
export const STARS = {
  max: 5,
  /** Zuwachs des Bonus je Stern (Anteil des Grundbonus) */
  step: 0.25,
} as const

export interface Treasure {
  id: string
  name: string
  rarity: TreasureRarity
}

/**
 * Die IDs stammen aus der ersten Fassung und stehen so in den gespeicherten Daten, deshalb bleiben sie.
 * Bilder: public/schaetze/<id>.webp. \u00ad = hier darf ein langes Wort getrennt werden
 */
export const TREASURES: readonly Treasure[] = [
  { id: 'schallplatte', name: 'Goldene Schall\u00adplatte', rarity: 'selten' },
  { id: 'namensschild', name: 'Siegelring', rarity: 'selten' },
  { id: 'sattel', name: 'Hufeisen', rarity: 'selten' },
  { id: 'enderperle', name: 'Sturmperle', rarity: 'selten' },
  { id: 'kompass', name: 'Kompass', rarity: 'selten' },
  { id: 'uhr', name: 'Taschenuhr', rarity: 'selten' },
  { id: 'trank', name: 'Kraft\u00adelixier', rarity: 'selten' },
  { id: 'laterne', name: 'Gruben\u00adlampe', rarity: 'selten' },
  { id: 'goldapfel', name: 'Goldene Hantel', rarity: 'episch' },
  { id: 'dreizack', name: 'Runenaxt', rarity: 'episch' },
  { id: 'herz', name: 'Rubinherz', rarity: 'episch' },
  { id: 'shulker', name: 'Runen\u00adwürfel', rarity: 'episch' },
  { id: 'enderauge', name: 'Stern\u00adglobus', rarity: 'episch' },
  { id: 'buch', name: 'Buch der Kraft', rarity: 'episch' },
  { id: 'lohenrute', name: 'Glutzepter', rarity: 'episch' },
  { id: 'totem', name: 'Siegerpokal', rarity: 'legendaer' },
  { id: 'netherstern', name: 'Polarstern', rarity: 'legendaer' },
  { id: 'elytra', name: 'Feuerfeder', rarity: 'legendaer' },
  { id: 'drachenkopf', name: 'Heldenhelm', rarity: 'legendaer' },
  { id: 'zauberapfel', name: 'Königs\u00adkrone', rarity: 'legendaer' },
  { id: 'streitkolben', name: 'Kristall\u00adhammer', rarity: 'legendaer' },
  { id: 'drachenei', name: 'Urzeit-Ei', rarity: 'mythisch' },
  { id: 'meteorkern', name: 'Meteoriten\u00adkern', rarity: 'mythisch' },
  { id: 'endkristall', name: 'Herz der Sonne', rarity: 'mythisch' },
]
export const TREASURE_BY_ID: Record<string, Treasure> = Object.fromEntries(TREASURES.map((t) => [t.id, t]))

/** Tiefen der Mine: je ORES_PER_ZONE Erze teilen sich einen Hintergrund (public/mine/bg-<Nr>.webp) */
export const MINE_ZONES = ['Der Stollen', 'Kristallhöhle', 'Lavatiefe', 'Leuchtgrotte', 'Die Leere'] as const
export const ORES_PER_ZONE = 4
