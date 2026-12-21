/**
 * TALENTE
 * Kleine Vorteile rund um Sammeln und Glück. Keines gibt XP oder verlangt mehr Training.
 * Punkte: 1 je 5 Level plus Treffer vom Glücksrad (siehe TALENT_POINTS).
 */
export interface TalentDef {
  id: string
  name: string
  text: string
  cost: number
  /** Muss vorher gewählt sein */
  requires?: string
  /** Pfad im 24er-Raster */
  path: string
}

export const TALENTS: readonly TalentDef[] = [
  { id: 'luck1', name: 'Glückspilz I', text: 'Das Glücksrad gibt spätestens beim 4. Dreh ohne Sammelstück eines.', cost: 1, path: 'M12 3a4 4 0 0 0-4 4c-3 0-4 4-2 6a4 4 0 0 0 6 3v5m0-18a4 4 0 0 1 4 4c3 0 4 4 2 6a4 4 0 0 1-6 3' },
  { id: 'luck2', name: 'Glückspilz II', text: 'Spätestens beim 3. Dreh ohne Sammelstück.', cost: 2, requires: 'luck1', path: 'M12 3l2.7 6 6.3.6-4.8 4.2 1.5 6.4L12 16.8l-5.7 3.4 1.5-6.4L3 9.6 9.3 9z' },
  { id: 'collector1', name: 'Sammler I', text: 'Überraschungs-Funde sind um ein Viertel wahrscheinlicher.', cost: 1, path: 'M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0' },
  { id: 'collector2', name: 'Sammler II', text: 'Funde sind um die Hälfte wahrscheinlicher (statt einem Viertel).', cost: 2, requires: 'collector1', path: 'M7 4h10l4 6-9 11L3 10zM3 10h18' },
  { id: 'double', name: 'Doppel-Dreh', text: 'Ein Rekord in einem geplanten Workout bringt einen Extra-Dreh.', cost: 2, requires: 'luck1', path: 'M12 12m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0M12 3v3M12 18v3M3 12h3M18 12h3' },
  { id: 'stock', name: 'Vorratskammer', text: 'Du kannst einen Freeze mehr aufbewahren.', cost: 1, requires: 'collector1', path: 'M12 3v18M7 6l10 12M17 6 7 18M4 12h16' },
]

/** Wirkung aller gewählten Talente. */
export interface TalentEffects {
  /** Dreh, bei dem spätestens ein Sammelstück kommt */
  pity: number
  /** Faktor auf die Fundchance */
  dropMult: number
  /** Rekord im Plan-Workout bringt Extra-Dreh */
  prSpin: boolean
  /** Zusätzliche Freeze-Plätze im Vorrat */
  freezeStock: number
}
