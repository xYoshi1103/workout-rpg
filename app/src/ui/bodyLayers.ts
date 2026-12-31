import type { MuscleId } from '../config/muscles'
import type { Figure } from '../db/types'
import type { BodyView } from '../game/bodyMap'
import { LUM, MASKS, load, lum, smooth, worldColors } from './bodyImage'

export type BodySide = 'front' | 'back'
/** Ganze Figur: der dunkle Körper und je Muskel eine eigene Lichtschicht */
export interface WholeBody { base: HTMLCanvasElement; lit: Partial<Record<MuscleId, HTMLCanvasElement>> }

/** Breite, auf die sich die Maße unten beziehen */
const FULL = 753
/** So passen die Beine unter den Oberkörper: Maßstab, Versatz nach rechts, nach unten */
const FIT: Record<Figure, Record<BodySide, [number, number, number]>> = {
  m: { front: [1.1, 4, 585], back: [1.09, -2, 600] },
  f: { front: [1.24, -4, 560], back: [1.22, -6, 585] },
}

export const SIDE_MUSCLES: Record<BodySide, MuscleId[]> = {
  front: [...new Set([...MASKS.front, ...MASKS.legs])],
  back: [...new Set([...MASKS.back, ...MASKS['legs-back']])],
}

const sheet = (w: number, h: number) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
  const g = canvas.getContext('2d', { willReadFrequently: true })!
  g.imageSmoothingQuality = 'high'
  return { canvas, g }
}

/** Eine Bildhälfte einfärben, gleiche Farben wie `drawBody`, nur jeder Muskel einzeln */
async function part(figure: Figure, view: BodyView, W: number) {
  const { body, hot, warm } = worldColors()
  const [img, masks] = await Promise.all([load(`${figure}-${view}`), load(`${figure}-${view}-m`)])
  const H = Math.round((img.naturalHeight / img.naturalWidth) * W)
  const base = sheet(W, H)
  base.g.drawImage(img, 0, 0, W, H)
  const data = base.g.getImageData(0, 0, W, H)
  const p = data.data
  const cell = masks.naturalWidth / MASKS[view].length
  const lit = MASKS[view].map((id, i) => {
    const s = sheet(W, H)
    s.g.drawImage(masks, i * cell, 0, cell, masks.naturalHeight, 0, 0, W, H)
    return { id, ...s, data: s.g.getImageData(0, 0, W, H) }
  })
  const skin = body.map((v) => 0.45 + (0.55 * v) / lum(body))
  const deep = warm.map((v) => v / lum(warm))
  const light = hot.map((v) => (0.9 * v) / lum(hot))
  const out = [0, 0, 0]
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) {
      for (const s of lit) s.data.data[i + 3] = 0
      continue
    }
    const r = p[i] / 255, b = p[i + 2] / 255
    const l = r * LUM[0] + (p[i + 1] / 255) * LUM[1] + b * LUM[2]
    const edge = smooth(0.02, 0.22, b - r)
    const t = smooth(0.12, 0.6, l)
    const white = smooth(0.6, 0.85, l) * 0.45
    for (let k = 0; k < 3; k++) out[k] = l * skin[k] * (1 - edge) + l * (deep[k] * (1 - t) + light[k] * t + white) * edge
    const e = Math.pow(l + (1 - smooth(0.02, 0.14, l)) * 0.21, 1.05) * 2.5
    const w = smooth(0.5, 1.05, e) * 0.34
    for (const s of lit) {
      const q = s.data.data
      if (!q[i + 3]) continue
      for (let k = 0; k < 3; k++) q[i + k] = 255 * (out[k] * 1.25 * 0.3 + (e * hot[k] * 0.98 + w) * 0.7)
      q[i + 3] *= 1 - edge * 0.55
    }
    for (let k = 0; k < 3; k++) p[i + k] = out[k] * 255
  }
  base.g.putImageData(data, 0, 0)
  for (const s of lit) s.g.putImageData(s.data, 0, 0)
  return { base: base.canvas, H, lit: new Map(lit.map((s) => [s.id, s.canvas])) }
}

const done = new Map<string, Promise<WholeBody>>()
/** Vorder- und Rückseite, dazu das kleine Bild unter Fortschritt */
const KEEP = 3

/** Ganze Figur von einer Seite. Die Beine liegen unten, der dunkle Stoff des Oberkörpers läuft darüber aus. */
export function wholeBody(figure: Figure, side: BodySide, width: number): Promise<WholeBody> {
  const key = JSON.stringify([figure, side, width, worldColors()])
  const old = done.get(key)
  if (old) return old
  const made = (async () => {
    const [up, low] = await Promise.all([part(figure, side, width), part(figure, side === 'front' ? 'legs' : 'legs-back', width)])
    const [scale, dx, dy] = FIT[figure][side]
    const k = width / FULL
    const w = width * scale, h = low.H * scale, x = (width - w) / 2 + dx * k
    const join = (a?: HTMLCanvasElement, b?: HTMLCanvasElement) => {
      const { canvas, g } = sheet(width, Math.round(dy * k + h))
      if (b) g.drawImage(b, x, dy * k, w, h)
      if (a) g.drawImage(a, 0, 0)
      return canvas
    }
    return { base: join(up.base, low.base), lit: Object.fromEntries(SIDE_MUSCLES[side].map((id) => [id, join(up.lit.get(id), low.lit.get(id))])) }
  })()
  made.catch(() => done.delete(key))
  if (done.size >= KEEP) done.delete(done.keys().next().value!)
  done.set(key, made)
  return made
}

/** Malt die Figur: `heat` 0 bis 1 je Muskel, der gewählte tritt hervor. */
export function paintWhole(canvas: HTMLCanvasElement, pic: WholeBody, heat: Partial<Record<MuscleId, number>>, selected: MuscleId | null): void {
  const g = canvas.getContext('2d')
  if (!g) return
  const { width: W, height: H } = pic.base
  if (canvas.width !== W || canvas.height !== H) Object.assign(canvas, { width: W, height: H })
  else g.clearRect(0, 0, W, H)
  g.drawImage(pic.base, 0, 0)
  for (const [id, layer] of Object.entries(pic.lit)) {
    const a = (heat[id as MuscleId] ?? 0) * (selected && selected !== id ? 0.42 : 1)
    if (a < 0.01) continue
    g.globalAlpha = Math.min(1, a)
    g.drawImage(layer, 0, 0)
  }
  const top = selected && pic.lit[selected]
  if (top) {
    g.globalCompositeOperation = 'lighter'
    g.filter = `blur(${Math.round(W / 43)}px)`
    g.globalAlpha = 0.55
    g.drawImage(top, 0, 0)
    g.filter = 'none'
    g.globalAlpha = 0.32
    g.drawImage(top, 0, 0)
    g.globalCompositeOperation = 'source-over'
  }
  g.globalAlpha = 1
}

/** Welcher Muskel liegt unter dem Finger? Ein Treffer in der Nähe reicht. x und y in Bildpunkten der Figur. */
export function muscleAt(pic: WholeBody, x: number, y: number): MuscleId | null {
  const R = Math.round(pic.base.width / 30)
  let best: MuscleId | null = null
  let most = 1500
  for (const [id, layer] of Object.entries(pic.lit)) {
    const d = layer.getContext('2d')!.getImageData(Math.round(x) - R, Math.round(y) - R, 2 * R, 2 * R).data
    let n = 0
    for (let i = 3; i < d.length; i += 4) {
      const q = (i - 3) / 4, dx = (q % (2 * R)) - R, dy = Math.floor(q / (2 * R)) - R
      n += d[i] / (1 + (dx * dx + dy * dy) / 40)
    }
    if (n > most) {
      most = n
      best = id as MuscleId
    }
  }
  return best
}
