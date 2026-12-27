/**
 * Kristallzahlen: Die Ziffern liegen als neutral gerenderte 3D-Bilder in public/kristall und werden hier
 * in die Farbe des Rangs getaucht. Die Metallfassung (dunkel in der Maske) bleibt Metall.
 */

/** Helle, mittlere und dunkle Farbe je Rang (Reihenfolge wie RANKS) */
export type Tone = readonly [hi: string, mid: string, lo: string]
export const RANK_TONES: readonly Tone[] = [
  ['#dfe5fb', '#7d86aa', '#333a57'],
  ['#ff9a9a', '#e0393f', '#5a1018'],
  ['#c3fbff', '#31c9da', '#0d4f63'],
  ['#ffc28a', '#e0651f', '#4a1c0c'],
  ['#d9c9ff', '#8d5cf0', '#2c1466'],
  ['#ffc4ff', '#d646e0', '#4d0f66'],
  ['#d2e2ff', '#5f8df0', '#152c6b'],
  ['#ffeb9a', '#e5ab17', '#4d3300'],
  ['#c2ffe8', '#1fd9a0', '#06503c'],
  ['#fff6d0', '#ffd84d', '#7a3cd6'],
]
/** Rekorde: selten wie Diamant, episch wie Leerenkristall, legendär wie Gold */
export const RECORD_TONE = { Selten: RANK_TONES[2], Episch: RANK_TONES[4], Legendär: RANK_TONES[7] } as const

type Rgb = [number, number, number]
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb
const mix = (a: Rgb, b: Rgb, t: number) => a.map((v, i) => v + (b[i] - v) * t) as Rgb
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const alpha = (h: string, a: number) => `rgba(${rgb(h).join(',')},${a})`
export const sheet = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) })

const images = new Map<string, Promise<HTMLImageElement>>()
export function loadImage(path: string): Promise<HTMLImageElement> {
  let p = images.get(path)
  if (!p) {
    p = new Promise((ok, fail) => {
      const img = new Image()
      img.onload = () => ok(img)
      img.onerror = () => { images.delete(path); fail(new Error(path)) }
      img.src = `${import.meta.env.BASE_URL}${path}.webp`
    })
    images.set(path, p)
  }
  return p
}
export const badgePath = (rank: number) => `raenge/${rank}`

const FILES: Record<string, string> = { ',': 'c', ':': 'd', '.': 'p' }
/** Das Komma ist im Bild höher gerendert, damit unten nichts abgeschnitten ist */
const COMMA_DROP = 0.155

/** Eine eingefärbte Ziffer, links und rechts knapp beschnitten */
async function glyph(ch: string, tone: Tone) {
  const file = FILES[ch] ?? ch
  const [img, mask] = await Promise.all([loadImage(`kristall/${file}`), loadImage(`kristall/${file}-m`)])
  const W = img.naturalWidth, H = img.naturalHeight
  const read = (i: HTMLImageElement) => {
    const g = sheet(W, H).getContext('2d', { willReadFrequently: true })!
    g.fillStyle = '#000'
    if (i === mask) g.fillRect(0, 0, W, H)
    g.drawImage(i, 0, 0, W, H)
    return { g, d: g.getImageData(0, 0, W, H) }
  }
  const { g, d } = read(img)
  const p = d.data, m = read(mask).d.data
  const [hi, mid, lo] = tone.map(rgb)
  const stops: [number, Rgb][] = [[0, mix(lo, [0, 0, 0], 0.62)], [0.3, lo], [0.58, mid], [0.8, hi], [1, [255, 255, 255]]]
  const ramp = Array.from({ length: 256 }, (_, i) => {
    let j = 0
    while (j < 3 && i / 255 > stops[j + 1][0]) j++
    return mix(stops[j][1], stops[j + 1][1], clamp((i / 255 - stops[j][0]) / (stops[j + 1][0] - stops[j][0])))
  })
  const metal = mix([255, 255, 255], hi, 0.55)
  let x0 = W, x1 = 0
  for (let i = 0, n = 0; i < p.length; i += 4, n++) {
    if (p[i + 3] < 8) continue
    const x = n % W
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    const l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255
    const gem = m[i] / 255
    const c = ramp[Math.round(255 * clamp((l - 0.5) * 1.45 + 0.47))]
    const steel = clamp((l - 0.45) * 1.2 + 0.47)
    for (let k = 0; k < 3; k++) p[i + k] = c[k] * gem + metal[k] * steel * (1 - gem)
  }
  g.putImageData(d, 0, 0)
  return { canvas: g.canvas, x: x0, w: x1 - x0 + 1, drop: ch === ',' ? COMMA_DROP * H : 0 }
}

/** Sichtbarer Bereich der Ziffern im gerenderten Bild (oben und unten ist Luft) */
const TOP = 0.11, BOTTOM = 0.89, BOTTOM_COMMA = 0.97

/** Fertige Zahl wie „27“, „62,5“ oder „5:30“ */
export async function crystalNumber(text: string, tone: Tone): Promise<HTMLCanvasElement> {
  const chars = [...text].filter((c) => /[0-9,.:]/.test(c))
  if (!chars.length) throw new Error(`Keine Zahl: ${text}`)
  const kinds = new Map<string, ReturnType<typeof glyph>>()
  for (const c of chars) if (!kinds.has(c)) kinds.set(c, glyph(c, tone))
  const parts = await Promise.all(chars.map((c) => kinds.get(c)!))
  const H = parts[0].canvas.height
  const gap = -H * 0.012
  const out = sheet(parts.reduce((s, q) => s + q.w + gap, -gap), H * ((chars.includes(',') ? BOTTOM_COMMA : BOTTOM) - TOP))
  const g = out.getContext('2d')!
  let x = 0
  for (const q of parts) {
    g.drawImage(q.canvas, q.x, 0, q.w, H, x, q.drop - H * TOP, q.w, H)
    x += q.w + gap
  }
  return out
}

/** Weicher Schein eines Bilds, klein gerechnet. `scale` = Größe gegenüber dem Original */
export function glowOf(src: HTMLCanvasElement | HTMLImageElement, radius: number) {
  const scale = 0.25
  const w = src.width * scale, h = src.height * scale, pad = radius * 3
  const out = sheet(w + pad * 2, h + pad * 2)
  const g = out.getContext('2d')!
  if ('filter' in g) {
    g.filter = `blur(${radius}px)`
    g.drawImage(src, pad, pad, w, h)
  } else {
    // Ältere iPhones können keinen Filter: stark verkleinern und wieder aufziehen
    const small = sheet(out.width / radius, out.height / radius)
    small.getContext('2d')!.drawImage(src, pad / radius, pad / radius, w / radius, h / radius)
    ;(g as CanvasRenderingContext2D).drawImage(small, 0, 0, out.width, out.height)
  }
  return { canvas: out, scale }
}

export interface Shard {
  img: HTMLCanvasElement
  poly: [number, number][]
  w: number; h: number
  x: number; y: number; vx: number; vy: number
  turn: number; spin: number; flip: number; flipSpeed: number; size: number; grow: number
}

/** Zerschneidet ein Bild in Scherben (Voronoi). Koordinaten von der Bildmitte aus. */
export function shatter(src: HTMLCanvasElement, w: number, h: number, count: number, density: number): Shard[] {
  const seeds = Array.from({ length: count }, () => [Math.random() * w, Math.random() * h])
  const out: Shard[] = []
  for (const a of seeds) {
    let poly: [number, number][] = [[0, 0], [w, 0], [w, h], [0, h]]
    for (const b of seeds) {
      if (a === b) continue
      const nx = b[0] - a[0], ny = b[1] - a[1]
      const side = (q: number[]) => (q[0] - (a[0] + b[0]) / 2) * nx + (q[1] - (a[1] + b[1]) / 2) * ny
      const cut: [number, number][] = []
      poly.forEach((q, i) => {
        const z = poly[(i + 1) % poly.length]
        const u = side(q), v = side(z)
        if (u <= 0) cut.push(q)
        if (u * v < 0) cut.push([q[0] + ((z[0] - q[0]) * u) / (u - v), q[1] + ((z[1] - q[1]) * u) / (u - v)])
      })
      poly = cut
      if (poly.length < 3) break
    }
    if (poly.length < 3) continue
    const xs = poly.map((q) => q[0]), ys = poly.map((q) => q[1])
    const x = Math.min(...xs), y = Math.min(...ys), sw = Math.max(...xs) - x, sh = Math.max(...ys) - y
    const img = sheet(sw * density, sh * density)
    const g = img.getContext('2d')!
    g.scale(density, density)
    g.beginPath()
    poly.forEach((q, i) => (i ? g.lineTo(q[0] - x, q[1] - y) : g.moveTo(q[0] - x, q[1] - y)))
    g.closePath()
    g.save()
    g.clip()
    g.drawImage(src, -x, -y, w, h)
    g.restore()
    g.globalCompositeOperation = 'source-atop'
    g.strokeStyle = 'rgba(255,255,255,0.8)'
    g.lineWidth = 1.6
    g.stroke()
    const cx = x + sw / 2 - w / 2, cy = y + sh / 2 - h / 2
    const dir = Math.atan2(cy, cx) + (Math.random() - 0.5) * 0.7, v = 130 + Math.random() * 330
    out.push({
      img, poly, w: sw, h: sh, x: cx, y: cy, vx: Math.cos(dir) * v, vy: Math.sin(dir) * v - 150,
      turn: 0, spin: (Math.random() - 0.5) * 9, flip: 0, flipSpeed: (3 + Math.random() * 8) * 0.5,
      size: 1, grow: Math.random() < 0.2 ? 1.6 : 0.15,
    })
  }
  return out
}
