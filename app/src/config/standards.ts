/**
 * Kraftstandards: Geschätztes 1RM im Verhältnis zum Körpergewicht. Richtwerte für Erwachsene,
 * ein Orientierungspunkt und kein Urteil. Jede Zahl ist der Einstieg in die jeweilige Stufe.
 */
export const STANDARD_LEVELS = ['Einsteiger', 'Anfänger', 'Fortgeschritten', 'Stark', 'Elite'] as const

/** Einstieg in Stufe 2 bis 5 (Anfänger bis Elite), als Vielfaches des Körpergewichts */
export const STANDARDS: Readonly<Record<string, readonly [number, number, number, number]>> = {
  bankdruecken: [0.75, 1.25, 1.75, 2.25],
  kniebeuge: [1.0, 1.5, 2.0, 2.75],
  kreuzheben: [1.25, 1.75, 2.5, 3.25],
  schulterdruecken: [0.5, 0.8, 1.1, 1.4],
  rudern: [0.6, 1.0, 1.4, 1.8],
}

export const BODY_WEIGHT = { default: 75, min: 35, max: 200 }
