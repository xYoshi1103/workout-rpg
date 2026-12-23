/**
 * DRAFT-KARTEN: Vor jedem Workout werden 3 Karten angeboten, du wählst eine (oder keine).
 * Jede Karte ist eine Trainingsvariante für diese Einheit, nie zusätzliches Volumen.
 * Selbst bestätigt, nie bestraft. Eine gespielte Karte in einer Plan-Einheit füllt die Glücksleiste.
 */
export type Rarity = 'common' | 'rare' | 'epic'

export interface DraftCard {
  id: string
  name: string
  rarity: Rarity
  text: string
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
  { id: 'tempo', name: 'Tempo-Satz', rarity: 'common', text: 'Beim ersten Arbeitssatz jeder Grundübung: 3 Sekunden runter, 1 Sekunde hoch.' },
  { id: 'halt', name: 'Der Halt', rarity: 'common', text: 'Halte bei der letzten Wiederholung jedes Satzes 1 Sekunde in der Spannung.' },
  { id: 'gefuehl', name: 'Muskel-Gefühl', rarity: 'common', text: 'Spüre bei jedem Satz bewusst den Zielmuskel arbeiten, statt nur das Gewicht zu bewegen.' },
  { id: 'atem', name: 'Ruhiger Atem', rarity: 'common', text: 'Atme bei jeder Wiederholung kontrolliert aus der Anstrengung heraus aus und halte nie die Luft an.' },
  { id: 'pausenprofi', name: 'Pausenprofi', rarity: 'common', text: 'Starte jeden Arbeitssatz erst, wenn der Pausen-Timer durchgelaufen ist.' },
  { id: 'zaeh', name: 'Zähe Hand', rarity: 'rare', text: 'Gib im letzten Satz der ersten Grundübung eine saubere Wiederholung mehr, wenn die Form hält.' },
  { id: 'reserve', name: 'Reserve im Tank', rarity: 'rare', text: 'Ein Satz pro Übung mit 2 Wiederholungen im Tank: sauber, schnell und kontrolliert.' },
  { id: 'sprinter', name: 'Sprinter', rarity: 'rare', text: 'Bei Isolationsübungen ist die Pause 15 Sekunden kürzer als empfohlen.' },
  { id: 'aufwaerm', name: 'Aufwärm-Held', rarity: 'rare', text: 'Mach vor der ersten Grundübung alle vorgeschlagenen Aufwärmsätze.' },
  { id: 'eine-sache', name: 'Eine Sache', rarity: 'rare', text: 'Wähle eine Technik-Kleinigkeit, zum Beispiel Schulterblätter zusammen, und achte nur auf sie.' },
  { id: 'perfekt', name: 'Perfekte Form', rarity: 'epic', text: 'Alle Sätze der ersten Grundübung ohne Schummeln: volle Bewegung, kontrolliertes Tempo.' },
  { id: 'tunnel', name: 'Tunnelblick', rarity: 'epic', text: 'Zwischen den Sätzen bleibt das Handy in der Hand nur für Timer und Eingabe, sonst nichts.' },
]

export const CARD_BY_ID: Record<string, DraftCard> = Object.fromEntries(CARDS.map((c) => [c.id, c]))
