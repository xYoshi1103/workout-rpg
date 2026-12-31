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
