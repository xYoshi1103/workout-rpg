import type { BodyMap } from '../game/bodyMap'
import type { ShareFacts } from '../game/shareCard'
import type { Figure } from '../db/types'
import { drawBody } from './bodyImage'

export interface ShareContent {
  date: string
  session: string
  facts: ShareFacts
  figure: BodyMap
  body: Figure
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

  // Figur mit den Muskeln von heute. Fehlt das Bild, bleibt der Platz leer.
  const pic = await drawBody(c.body, c.figure, 753).catch(() => null)
  if (pic) {
    // Oben und unten weich auslaufen lassen, auf einer Kopie, denn das Original wird wiederverwendet
    const layer = Object.assign(document.createElement('canvas'), { width: pic.width, height: pic.height })
    const f = layer.getContext('2d')!
    f.drawImage(pic, 0, 0)
    f.globalCompositeOperation = 'destination-in'
    const fade = f.createLinearGradient(0, 0, 0, pic.height)
    for (const [at, a] of [[0, 0], [0.12, 1], [0.62, 1], [0.95, 0]]) fade.addColorStop(at, `rgba(0, 0, 0, ${a})`)
    f.fillStyle = fade
    f.fillRect(0, 0, pic.width, pic.height)
    const height = 290
    const width = (pic.width / pic.height) * height
    g.drawImage(layer, (W - width) / 2, 42, width, height)
  }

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
