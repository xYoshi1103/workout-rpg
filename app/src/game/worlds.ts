import { WORLDS, type World } from '../config/worlds'

/** Nach einem Prestige bleibt alles offen. */
export const worldOpen = (w: World, level: number, prestige = 0) => prestige > 0 || level >= w.level

/** Gewählte Farbwelt, falls offen, sonst die erste. */
export function activeWorld(id: string | undefined, level: number, prestige = 0): World {
  const w = WORLDS.find((x) => x.id === id)
  return w && worldOpen(w, level, prestige) ? w : WORLDS[0]
}

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** Kontrast zweier Farben nach WCAG (1 bis 21) */
export const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
