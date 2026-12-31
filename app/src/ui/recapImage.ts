import type { Figure, PhotoRecord } from '../db/types'
import type { BodyMap } from '../game/bodyMap'
import { drawBody } from './bodyImage'
import { W, faded, openShareCanvas, type ShareCanvas } from './shareCanvas'

export interface RecapImage {
  /** „10-Wochen-Programm“ */
  plan: string
  /** „10 Wochen“ oder „Halbzeit“ */
  title: string
  sub: string
  stats: Array<{ value: string; label: string }>
  gains: Array<{ name: string; from: string; to: string }>
  figure: BodyMap
  body: Figure
  /** Nur gesetzt, wenn du deine Fotos ausdrücklich dabeihaben willst */
  photos?: { before: PhotoRecord; after: PhotoRecord; cut: boolean; labels: [string, string] }
}

const PH = 236, PW = 177, PX = 1, TOP = 50

/** Ein Foto auf eigener Fläche, auf Wunsch nur der Körper */
async function photoLayer(p: PhotoRecord, cut: boolean): Promise<HTMLCanvasElement> {
  const c = Object.assign(document.createElement('canvas'), { width: PW * 3, height: PH * 3 })
  const g = c.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  const img = await createImageBitmap(p.image)
  if (cut && p.mask) {
    const mask = await createImageBitmap(p.mask)
    g.drawImage(mask, 0, 0, c.width, c.height)
    g.globalCompositeOperation = 'source-in'
    mask.close()
  }
  g.drawImage(img, 0, 0, c.width, c.height)
  img.close()
  return c
}

async function drawPhotos({ g, write, colors }: ShareCanvas, p: NonNullable<RecapImage['photos']>) {
  const layers = await Promise.all([p.before, p.after].map((x) => photoLayer(x, p.cut)))
  layers.forEach((layer, i) => {
    const x = i ? W - PX - PW : PX
    if (p.cut) g.drawImage(faded(layer, [[0, 1], [0.74, 1], [1, 0]]), x, TOP, PW, PH)
    else {
      // Mit Hintergrund bekommt jedes Foto einen Rahmen
      const w = 150, h = 200, fx = i ? W / 2 + 6 : W / 2 - 6 - w
      g.save()
      g.beginPath()
      g.roundRect(fx, TOP + 6, w, h, 16)
      g.clip()
      g.drawImage(layer, fx, TOP + 6, w, h)
      g.restore()
    }
    write(p.labels[i], i ? W * 0.75 : W * 0.25, TOP + PH - 8, 13, i ? colors.text : colors.muted, 600)
  })
}

/** Zeichnet den Rückblick als Hochkant-Bild. */
export async function recapImage(c: RecapImage): Promise<Blob | null> {
  const sheet = await openShareCanvas()
  if (!sheet) return null
  const { g, write, head, body } = sheet
  const { text, muted, lime } = sheet.colors
  write(c.plan, 24, 36, 13, muted, 400, body, 'left', 200)
  write('Workout RPG', W - 24, 36, 13, muted, 400, body, 'right', 100)

  if (c.photos) await drawPhotos(sheet, c.photos)
  else {
    const pic = await drawBody(c.body, c.figure, 753).catch(() => null)
    if (pic) {
      const height = 290, width = (pic.width / pic.height) * height
      g.drawImage(faded(pic, [[0, 0], [0.12, 1], [0.6, 1], [0.92, 0]]), (W - width) / 2, 42, width, height)
    }
  }

  write(c.title, W / 2, 336, 50, lime, 700, head)
  write(c.sub, W / 2, 360, 15, text, 600)

  g.fillStyle = '#ffffff1f'
  g.fillRect(24, 382, W - 48, 1)
  g.fillRect(24, 450, W - 48, 1)
  const col = (W - 48) / c.stats.length
  c.stats.forEach((s, i) => {
    const x = 24 + col * (i + 0.5)
    write(s.value, x, 416, 28, text, 700, head, 'center', col - 8)
    write(s.label, x, 436, 13, muted, 400, body, 'center', col - 8)
  })

  if (c.gains.length) {
    write(c.gains.length > 1 ? 'Meine größten Steigerungen' : 'Meine größte Steigerung', 24, 480, 13, muted, 400, body, 'left')
    // Lange Namen kleiner statt gestaucht, alle in derselben Größe
    let size = 15.5
    do g.font = `600 ${size}px ${body}`
    while (c.gains.some((x) => g.measureText(x.name).width > 184) && (size -= 0.5) > 12)
    c.gains.forEach((x, i) => {
      const y = 510 + i * 38
      write(x.name, 24, y, size, text, 600, body, 'left', 184)
      write(x.to, W - 24, y, 18, lime, 700, head, 'right', 70)
      g.font = `700 18px ${head}`
      const w = Math.min(70, g.measureText(x.to).width)
      write(`${x.from}  →`, W - 32 - w, y, 15, muted, 400, body, 'right', 70)
    })
  }
  return sheet.done()
}
