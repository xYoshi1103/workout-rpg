import type { BodyMap } from '../game/bodyMap'
import type { ShareFacts } from '../game/shareCard'
import { HEAD, VIEW, halfParts } from './BodyFigure'

export interface ShareContent {
  date: string
  session: string
  facts: ShareFacts
  figure: BodyMap
  record?: string
  ores: string[]
}

const W = 360
const H = 640
const SCALE = 3

const load = (src: string) => new Promise<HTMLImageElement | null>((done) => {
  const img = new Image()
  img.onload = () => done(img)
  img.onerror = () => done(null)
  img.src = src
})

/** Zeichnet das Workout als Hochkant-Bild (1080 × 1920) in den Farben der gewählten Farbwelt. */
export async function shareImage(c: ShareContent): Promise<Blob | null> {
  const css = getComputedStyle(document.documentElement)
  const color = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  const bg = color('--bg', '#0c0e1d')
  const text = color('--text', '#f2f3ff')
  const muted = color('--muted', '#a5abd0')
  const lime = color('--lime', '#c8ff3d')
  const head = color('--font-head', 'sans-serif')
  const body = color('--font-body', 'sans-serif')
  const ores = (await Promise.all(c.ores.map(load))).filter((i) => i !== null)
  await document.fonts.ready

  const canvas = document.createElement('canvas')
  canvas.width = W * SCALE
  canvas.height = H * SCALE
  const g = canvas.getContext('2d')
  if (!g) return null
  g.scale(SCALE, SCALE)

  const back = g.createLinearGradient(0, 0, 0, H * 0.8)
  back.addColorStop(0, color('--hero', '#232a5c'))
  back.addColorStop(1, bg)
  g.fillStyle = back
  g.fillRect(0, 0, W, H)
  const glow = g.createRadialGradient(W * 0.7, 150, 0, W * 0.7, 150, 250)
  const heroGlow = color('--heroGlow', '#5b43bd')
  glow.addColorStop(0, heroGlow)
  glow.addColorStop(1, `${heroGlow}00`)
  g.fillStyle = glow
  g.fillRect(0, 0, W, H)

  const write = (value: string, x: number, y: number, size: number, fill: string, weight = 400, family = body, align: CanvasTextAlign = 'center', max = W - 48) => {
    g.font = `${weight} ${size}px ${family}`
    g.fillStyle = fill
    g.textAlign = align
    g.fillText(value, x, y, max)
  }
  write(c.date, 24, 36, 13, muted, 400, body, 'left')
  write('Workout RPG', W - 24, 36, 13, muted, 400, body, 'right')

  // Figur: auf eigener Fläche zeichnen, damit sie sauber beschnitten ist und unten ausläuft
  const [vx, vy, vw, vh] = VIEW[c.figure.crop].split(' ').map(Number)
  const height = 230
  const k = height / vh
  const layer = document.createElement('canvas')
  layer.width = Math.ceil(vw * k * SCALE)
  layer.height = height * SCALE
  const f = layer.getContext('2d')
  if (!f) return null
  f.scale(k * SCALE, k * SCALE)
  f.translate(-vx, -vy)
  f.lineWidth = 1.6
  f.lineJoin = 'round'
  f.strokeStyle = bg
  const draw = (d: string, fill: string) => {
    const path = new Path2D(d)
    f.fillStyle = fill
    f.fill(path)
    f.stroke(path)
  }
  const fills = { base: color('--body', '#39427f'), hot: color('--hot', '#22d3ee'), warm: color('--warm', '#7d6be0') }
  const parts = halfParts(c.figure)
  const half = () => parts.forEach((p) => draw(p.d, fills[p.heat ?? 'base']))
  draw(HEAD, fills.base)
  half()
  f.translate(200, 0)
  f.scale(-1, 1)
  half()
  f.setTransform(1, 0, 0, 1, 0, 0)
  f.globalCompositeOperation = 'destination-in'
  const fade = f.createLinearGradient(0, layer.height * 0.6, 0, layer.height)
  fade.addColorStop(0, '#000f')
  fade.addColorStop(1, '#0000')
  f.fillStyle = fade
  f.fillRect(0, 0, layer.width, layer.height)
  g.drawImage(layer, (W - vw * k) / 2, 52, vw * k, height)

  write(c.session, W / 2, 300, 48, text, 700, head)
  write('geschafft', W / 2, 324, 15, muted)
  write(c.facts.big, W / 2, 392, 64, lime, 700, head)
  write(c.facts.bigLabel, W / 2, 416, 15, text, 600)

  g.fillStyle = '#ffffff1f'
  g.fillRect(24, 434, W - 48, 1)
  g.fillRect(24, 498, W - 48, 1)
  const col = (W - 48) / c.facts.stats.length
  c.facts.stats.forEach((s, i) => {
    const x = 24 + col * (i + 0.5)
    write(s.value, x, 466, 26, text, 700, head)
    write(s.label, x, 486, 13, muted)
  })

  if (c.record) {
    g.beginPath()
    g.roundRect(24, 512, W - 48, 46, 16)
    g.fillStyle = '#ffd84d1f'
    g.fill()
    g.strokeStyle = '#ffd84d99'
    g.lineWidth = 1
    g.stroke()
    write('Neuer Rekord', 40, 541, 14, '#ffd84d', 700, body, 'left', 110)
    write(c.record, W - 40, 541, 14, text, 500, body, 'right', 170)
  }
  if (ores.length) {
    const size = 52
    const start = W / 2 - (ores.length * size) / 2 - 36
    ores.forEach((img, i) => g.drawImage(img, start + i * size, 570, size, size))
    write('abgebaut', start + ores.length * size + 8, 601, 13, muted, 400, body, 'left')
  }
  // toDataURL statt toBlob: toBlob wartet auf Leerlauf und braucht dann oft viele Sekunden
  return (await fetch(canvas.toDataURL('image/png'))).blob()
}
