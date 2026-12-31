import type { BodyMap } from '../game/bodyMap'
import type { ShareFacts } from '../game/shareCard'
import type { Figure } from '../db/types'
import { drawBody } from './bodyImage'
import { W, faded, openShareCanvas } from './shareCanvas'

export interface ShareContent {
  date: string
  session: string
  facts: ShareFacts
  figure: BodyMap
  body: Figure
  record?: string
  ores: string[]
}

const load = (src: string) => new Promise<HTMLImageElement | null>((done) => {
  const img = new Image()
  img.onload = () => done(img)
  img.onerror = () => done(null)
  img.src = src
})

/** Zeichnet das Workout als Hochkant-Bild. */
export async function shareImage(c: ShareContent): Promise<Blob | null> {
  const ores = (await Promise.all(c.ores.map(load))).filter((i) => i !== null)
  const sheet = await openShareCanvas()
  if (!sheet) return null
  const { g, write, head, body } = sheet
  const { text, muted, lime } = sheet.colors
  write(c.date, 24, 36, 13, muted, 400, body, 'left')
  write('Workout RPG', W - 24, 36, 13, muted, 400, body, 'right')

  // Figur mit den Muskeln von heute. Fehlt das Bild, bleibt der Platz leer.
  const pic = await drawBody(c.body, c.figure, 753).catch(() => null)
  if (pic) {
    const height = 290
    const width = (pic.width / pic.height) * height
    g.drawImage(faded(pic, [[0, 0], [0.12, 1], [0.62, 1], [0.95, 0]]), (W - width) / 2, 42, width, height)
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
  return sheet.done()
}
