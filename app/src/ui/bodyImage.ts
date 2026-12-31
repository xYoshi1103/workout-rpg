import type { MuscleId } from '../config/muscles'
import { bodyView, type BodyMap, type BodyView } from '../game/bodyMap'
import type { Figure } from '../db/types'

/** Meldet, dass App.tsx die Farben einer anderen Farbwelt gesetzt hat */
export const WORLD_CHANGED = 'world-changed'

/** Reihenfolge der Muskeln in den Maskenbildern (public/koerper/…-m.webp, nebeneinander) */
export const MASKS: Record<BodyView, MuscleId[]> = {
  front: ['schultern', 'brust', 'bizeps', 'trizeps', 'bauch'],
  back: ['schultern', 'trizeps', 'ruecken'],
  legs: ['quads', 'waden'],
  'legs-back': ['po', 'hams', 'waden'],
}

type Rgb = [number, number, number]
export const LUM: Rgb = [0.3, 0.55, 0.15]
export const lum = (c: ArrayLike<number>) => c[0] * LUM[0] + c[1] * LUM[1] + c[2] * LUM[2]
export const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Farbwelt aus den CSS-Variablen, Werte 0 bis 1 */
export function worldColors() {
  const css = getComputedStyle(document.documentElement)
  const rgb = (name: string, fallback: string): Rgb => {
    const v = css.getPropertyValue(name).trim()
    const hex = /^#[0-9a-f]{6}$/i.test(v) ? v : fallback
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb
  }
  return { body: rgb('--body', '#39427f'), hot: rgb('--hot', '#22d3ee'), warm: rgb('--warm', '#7d6be0') }
}

const images = new Map<string, Promise<HTMLImageElement>>()
export function load(name: string) {
  let p = images.get(name)
  if (!p) {
    p = new Promise((ok, fail) => {
      const img = new Image()
      img.onload = () => ok(img)
      img.onerror = () => { images.delete(name); fail(new Error(name)) }
      img.src = `${import.meta.env.BASE_URL}koerper/${name}.webp`
    })
    images.set(name, p)
  }
  return p
}

/** Fertige Bilder merken, damit die Startseite beim Zurückkommen sofort steht */
const done = new Map<string, HTMLCanvasElement>()
const KEEP = 40

const keyOf = (figure: Figure, map: BodyMap, width: number) =>
  JSON.stringify([figure, bodyView(map), Object.entries(map.heat).sort(), width, worldColors()])

export const readyBody = (figure: Figure, map: BodyMap, width: number) => done.get(keyOf(figure, map, width))

/**
 * Malt die Figur in den Farben der gewählten Farbwelt: Haut im Ton der Karten, Lichtkante in der
 * Leuchtfarbe, trainierte Muskeln leuchten von innen (mithelfende in der zweiten Farbe).
 */
export async function drawBody(figure: Figure, map: BodyMap, width: number): Promise<HTMLCanvasElement> {
  const key = keyOf(figure, map, width)
  const old = done.get(key)
  if (old) return old
  const view = bodyView(map)
  const { body, hot, warm } = worldColors()
  const [img, masks] = await Promise.all([load(`${figure}-${view}`), load(`${figure}-${view}-m`)])

  const W = Math.min(width, img.naturalWidth)
  const H = Math.round((img.naturalHeight / img.naturalWidth) * W)
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const g = canvas.getContext('2d', { willReadFrequently: true })!
  g.imageSmoothingQuality = 'high'
  g.drawImage(img, 0, 0, W, H)
  const data = g.getImageData(0, 0, W, H)
  const p = data.data

  // Masken: Deckkraft trainierter und mithelfender Muskeln
  const heatMask = (level: 'hot' | 'warm') => {
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H })
    const m = c.getContext('2d', { willReadFrequently: true })!
    const cell = masks.naturalWidth / MASKS[view].length
    let any = false
    MASKS[view].forEach((id, i) => {
      if (map.heat[id] !== level) return
      any = true
      m.drawImage(masks, i * cell, 0, cell, masks.naturalHeight, 0, 0, W, H)
    })
    return any ? m.getImageData(0, 0, W, H).data : null
  }
  const mHot = heatMask('hot')
  const mWarm = heatMask('warm')

  const skin = body.map((v) => 0.45 + (0.55 * v) / lum(body)) // Hauch der Weltfarbe, nicht mehr
  const deep = warm.map((v) => v / lum(warm))
  const light = hot.map((v) => (0.9 * v) / lum(hot))
  const out: Rgb = [0, 0, 0]
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue
    const r = p[i] / 255, b = p[i + 2] / 255
    const l = r * LUM[0] + (p[i + 1] / 255) * LUM[1] + b * LUM[2]
    const edge = smooth(0.02, 0.22, b - r) // Anteil Licht statt Haut
    const t = smooth(0.12, 0.6, l)
    const white = smooth(0.6, 0.85, l) * 0.45
    for (let k = 0; k < 3; k++) {
      const rim = l * (deep[k] * (1 - t) + light[k] * t + white)
      out[k] = l * skin[k] * (1 - edge) + rim * edge
    }
    for (const [mask, color, power] of [[mWarm, warm, 0.5], [mHot, hot, 0.64]] as const) {
      const f = mask ? (mask[i + 3] / 255) * (1 - edge * 0.55) : 0
      if (!f) continue
      // schwarzer Stoff (Po unter der Hose) würde sonst nicht leuchten
      const e = Math.pow(l + (1 - smooth(0.02, 0.14, l)) * 0.21, 1.05) * 2.5
      const w = smooth(0.5, 1.05, e) * 0.34
      for (let k = 0; k < 3; k++) out[k] = out[k] * (1 - f) + (out[k] * 1.25 * (1 - power) + (e * color[k] * 0.95 + w) * power) * f
    }
    for (let k = 0; k < 3; k++) p[i + k] = out[k] * 255
  }
  g.putImageData(data, 0, 0)
  if (done.size >= KEEP) done.delete(done.keys().next().value!)
  done.set(key, canvas)
  return canvas
}
