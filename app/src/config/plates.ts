/** Scheiben je Seite, die schwerste zuerst */
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
export const LB_PLATES = [45, 35, 25, 10, 5, 2.5]

const straight = { kg: 20, lb: 45 }
const curl = { kg: 10, lb: 25 }

/** Übungen mit Stange und ihr übliches Stangengewicht */
export const PLATE_BARS: Record<string, { kg: number; lb: number }> = {
  bankdruecken: straight, schraegbank: straight, 'enges-bankdruecken': straight, schulterdruecken: straight,
  rudern: straight, kniebeuge: straight, rdl: straight, kreuzheben: straight, 'hip-thrust': straight,
  'langhantel-curls': straight, 't-hantel-rudern': straight,
  'french-press': curl, 'sz-curls': curl, 'scott-curls': curl,
}
