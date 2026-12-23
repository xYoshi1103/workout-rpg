/**
 * DRAFT-KARTEN: Vor jedem Workout werden 3 Karten angeboten, du wählst eine (oder keine).
 * In einem Run kommen sie aus deinem Deck, sonst aus allen freigeschalteten Karten.
 * Jede Karte ist eine Trainingsvariante für diese Einheit, nie zusätzliches Volumen.
 * Selbst bestätigt, nie bestraft. Eine gespielte Karte in einer Plan-Einheit füllt die Glücksleiste.
 */
export type Rarity = 'common' | 'rare' | 'epic'

/** Drei gleiche Typen in einer Run-Woche ergeben eine Kombo (siehe config/run.ts) */
export type CardType = 'technik' | 'kraft' | 'fokus'
export const CARD_TYPE: Record<CardType, string> = { technik: 'Technik', kraft: 'Kraft', fokus: 'Fokus' }

export interface DraftCard {
  id: string
  name: string
  rarity: Rarity
  type: CardType
  text: string
  /** Fordert mehr Anstrengung: kommt in leichten Wochen nicht vor */
  hard?: boolean
  /** Erst nach so vielen geschafften Runs dabei */
  unlockAfter?: number
}

export const RARITY = {
  common: { name: 'Gewöhnlich', weight: 0.6, color: '#22D3EE' },
  rare: { name: 'Selten', weight: 0.3, color: '#A78BFA' },
  epic: { name: 'Episch', weight: 0.1, color: '#FF8A3D' },
} as const satisfies Record<Rarity, { name: string; weight: number; color: string }>

export const DRAFT = {
  /** So viele Karten werden angeboten */
  offer: 3,
  /** Die Karten der letzten so vielen Einheiten kommen nicht gleich wieder */
  avoidRecent: 2,
  /** Zusatzpunkte für die Glücksleiste, wenn die Karte in einem Plan-Workout erfüllt wurde */
  luckPoints: 1,
}

export const CARDS: readonly DraftCard[] = [
  { id: 'tempo', name: 'Tempo-Satz', rarity: 'common', type: 'technik', text: 'Beim ersten Arbeitssatz jeder Grundübung: 3 Sekunden runter, 1 Sekunde hoch.' },
  { id: 'halt', name: 'Der Halt', rarity: 'common', type: 'technik', text: 'Halte bei der letzten Wiederholung jedes Satzes 1 Sekunde in der Spannung.' },
  { id: 'gefuehl', name: 'Muskel-Gefühl', rarity: 'common', type: 'technik', text: 'Spüre bei jedem Satz bewusst den Zielmuskel arbeiten, statt nur das Gewicht zu bewegen.' },
  { id: 'tiefe', name: 'Voller Weg', rarity: 'common', type: 'technik', text: 'Nutze bei jeder Wiederholung den vollen Bewegungsweg, den du sauber kontrollieren kannst.' },
  { id: 'eine-sache', name: 'Eine Sache', rarity: 'rare', type: 'technik', text: 'Wähle eine Technik-Kleinigkeit, zum Beispiel Schulterblätter zusammen, und achte nur auf sie.' },
  { id: 'leise', name: 'Leise Gewichte', rarity: 'rare', type: 'technik', text: 'Setze jedes Gewicht so kontrolliert ab, dass man es kaum hört.', unlockAfter: 1 },
  { id: 'perfekt', name: 'Perfekte Form', rarity: 'epic', type: 'technik', text: 'Alle Sätze der ersten Grundübung ohne Schummeln: volle Bewegung, kontrolliertes Tempo.' },
  { id: 'zeitlupe', name: 'Zeitlupe', rarity: 'epic', type: 'technik', text: 'Im letzten Satz einer Isolationsübung: 5 Sekunden absenken. Nimm dafür weniger Gewicht.', unlockAfter: 3 },
  { id: 'explosiv', name: 'Explosiv hoch', rarity: 'common', type: 'kraft', text: 'Bewege das Gewicht in jeder Wiederholung zügig nach oben und kontrolliert nach unten.' },
  { id: 'spannung', name: 'Unter Spannung', rarity: 'common', type: 'kraft', text: 'Baue vor jeder Wiederholung einer Grundübung bewusst Spannung im ganzen Körper auf.' },
  { id: 'griff', name: 'Fester Griff', rarity: 'common', type: 'kraft', text: 'Greife die Stange oder Hantel bei jedem Satz so fest du kannst.' },
  { id: 'zaeh', name: 'Zähe Hand', rarity: 'rare', type: 'kraft', text: 'Gib im letzten Satz der ersten Grundübung eine saubere Wiederholung mehr, wenn die Form hält.', hard: true },
  { id: 'reserve', name: 'Reserve im Tank', rarity: 'rare', type: 'kraft', text: 'Beende einen Satz pro Übung mit genau 2 Wiederholungen im Tank.', hard: true },
  { id: 'ansage', name: 'Klare Ansage', rarity: 'rare', type: 'kraft', text: 'Lege vor jedem Satz deine Wiederholungszahl fest und triff sie genau.', unlockAfter: 2 },
  { id: 'anker', name: 'Schwerer Anfang', rarity: 'rare', type: 'kraft', text: 'Beginne mit deiner schwersten Grundübung, solange du frisch bist.', hard: true, unlockAfter: 1 },
  { id: 'punktlandung', name: 'Punktlandung', rarity: 'epic', type: 'kraft', text: 'Beende jeden Arbeitssatz mit 1 bis 2 Wiederholungen im Tank, nicht mehr und nicht weniger.', hard: true, unlockAfter: 4 },
  { id: 'atem', name: 'Ruhiger Atem', rarity: 'common', type: 'fokus', text: 'Nimm vor jedem Satz drei ruhige, tiefe Atemzüge.' },
  { id: 'pausenprofi', name: 'Pausenprofi', rarity: 'common', type: 'fokus', text: 'Starte jeden Arbeitssatz erst, wenn der Pausen-Timer durchgelaufen ist.' },
  { id: 'protokoll', name: 'Ehrliches Protokoll', rarity: 'common', type: 'fokus', text: 'Trage bei jedem Arbeitssatz ein, wie viele Wiederholungen noch im Tank waren.' },
  { id: 'sprinter', name: 'Sprinter', rarity: 'rare', type: 'fokus', text: 'Mach bei Isolationsübungen 15 Sekunden kürzere Pausen als empfohlen.', hard: true },
  { id: 'aufwaerm', name: 'Aufwärm-Held', rarity: 'rare', type: 'fokus', text: 'Mach vor der ersten Grundübung alle vorgeschlagenen Aufwärmsätze.' },
  { id: 'ritual', name: 'Ritual', rarity: 'rare', type: 'fokus', text: 'Mach vor jedem schweren Satz dieselben drei Handgriffe in derselben Reihenfolge.', unlockAfter: 2 },
  { id: 'wasser', name: 'Wasserträger', rarity: 'common', type: 'fokus', text: 'Trink nach jeder Übung ein paar Schlucke Wasser.', unlockAfter: 3 },
  { id: 'tunnel', name: 'Tunnelblick', rarity: 'epic', type: 'fokus', text: 'Nutze das Handy zwischen den Sätzen nur für Timer und Eingabe, sonst für nichts.' },
  { id: 'ausklang', name: 'Ausklang', rarity: 'rare', type: 'fokus', text: 'Dehne am Ende zwei Minuten locker die Muskeln, die du trainiert hast.', unlockAfter: 4 },
]

/** Karten, die nach so vielen geschafften Runs verfügbar sind. */
export const unlockedCards = (runsDone: number): DraftCard[] => CARDS.filter((c) => (c.unlockAfter ?? 0) <= runsDone)

export const CARD_BY_ID: Record<string, DraftCard> = Object.fromEntries(CARDS.map((c) => [c.id, c]))
