/** Farbwelten: Hintergrund, Karten und Nebenfarben. Die Farbe der Knöpfe kommt vom Farbthema (rewards.ts). */
export interface World {
  id: string
  name: string
  text: string
  /** Ab diesem Level wählbar */
  level: number
  colors: {
    bg: string; card: string; line: string; muted: string
    /** Fortschritt und "jetzt dran" */
    cyan: string
    /** Auswahl und Marken */
    violet: string
    /** Schein oben auf jeder Seite */
    glow: string
    /** Große Karte: oben und Schein hinter der Figur */
    hero: string; heroGlow: string
    /** Tasten oben und unten */
    key: string; key2: string
    /** Figur: Körper, trainiert, hilft mit */
    body: string; hot: string; warm: string
  }
}

export const WORLDS: readonly World[] = [
  { id: 'neon', name: 'Neon', text: 'Blau und Violett', level: 1, colors: { bg: '#0b0d1a', card: '#151933', line: '#262c57', muted: '#a3acd0', cyan: '#22d3ee', violet: '#a78bfa', glow: '#4a35a0', hero: '#232a5c', heroGlow: '#5b43bd', key: '#343d7c', key2: '#272e62', body: '#39427f', hot: '#22d3ee', warm: '#7d6be0' } },
  { id: 'glut', name: 'Glut', text: 'Grau und Orange', level: 1, colors: { bg: '#0d0e14', card: '#181a23', line: '#2e313e', muted: '#a5a9b9', cyan: '#ff9468', violet: '#dfe2ec', glow: '#2b2d39', hero: '#262934', heroGlow: '#494d60', key: '#353948', key2: '#2a2d39', body: '#3a3e4d', hot: '#f0764a', warm: '#9d5945' } },
  { id: 'smaragd', name: 'Smaragd', text: 'Tiefes Grün', level: 10, colors: { bg: '#07120e', card: '#10231b', line: '#1f4033', muted: '#9cbcae', cyan: '#3ee6b0', violet: '#a9ec9a', glow: '#155740', hero: '#17382c', heroGlow: '#1f7a55', key: '#26533f', key2: '#1b3e30', body: '#2a5342', hot: '#3ee6a0', warm: '#2f9470' } },
  { id: 'eis', name: 'Eis', text: 'Kühles Blaugrau', level: 25, colors: { bg: '#0a1118', card: '#14212e', line: '#27394c', muted: '#a1b7ca', cyan: '#7fe0ff', violet: '#bdd6ff', glow: '#2b5578', hero: '#1c3247', heroGlow: '#3d7aa5', key: '#2d4963', key2: '#22384c', body: '#36546d', hot: '#7fe0ff', warm: '#4f8db5' } },
  { id: 'nether', name: 'Nether', text: 'Dunkelrot und Gold', level: 40, colors: { bg: '#14080a', card: '#251114', line: '#472227', muted: '#d0abab', cyan: '#ffc24a', violet: '#ff9c86', glow: '#6b1a1c', hero: '#3d171b', heroGlow: '#9c2a24', key: '#5a282c', key2: '#451e21', body: '#5f2d31', hot: '#ffc24a', warm: '#c65a35' } },
]
