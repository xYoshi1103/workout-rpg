/** Zeichnet die teilbare Rückblick-Karte. Alles passiert auf dem Gerät, nichts wird hochgeladen. */
export interface CardData {
  heading: string
  period: string
  /** Titel und Level, z. B. "Redstone-Tüftler · Level 14" */
  player: string
  accent: string
  stats: { label: string; value: string }[]
  footer?: string
}

const W = 1080
const H = 1350
const HEAD = '"Space Grotesk Variable", system-ui, sans-serif'
const BODY = '"Inter Variable", system-ui, sans-serif'

/** Größte Schrift, mit der der Text in die Breite passt. */
function fit(c: CanvasRenderingContext2D, text: string, size: number, width: number, weight = 700, font = HEAD) {
  let s = size
  do c.font = `${weight} ${s}px ${font}`
  while (c.measureText(text).width > width && (s -= 2) > 20)
}

export async function renderCard(d: CardData): Promise<Blob> {
  await Promise.all([document.fonts.load(`700 60px ${HEAD}`), document.fonts.load(`500 30px ${BODY}`)]).catch(() => {})
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')!

  c.fillStyle = '#0b0d1a'
  c.fillRect(0, 0, W, H)
  const glow = c.createRadialGradient(W / 2, 80, 0, W / 2, 80, 900)
  glow.addColorStop(0, 'rgba(120, 80, 255, 0.55)')
  glow.addColorStop(1, 'rgba(120, 80, 255, 0)')
  c.fillStyle = glow
  c.fillRect(0, 0, W, H)

  c.fillStyle = d.accent
  fit(c, d.heading.toUpperCase(), 40, W - 160)
  c.fillText(d.heading.toUpperCase(), 80, 130)
  c.fillStyle = '#f2f4ff'
  fit(c, d.period, 120, W - 160)
  c.fillText(d.period, 80, 255)
  c.fillStyle = '#c9cff0'
  fit(c, d.player, 42, W - 160, 500, BODY)
  c.fillText(d.player, 80, 330)

  const gap = 32
  const bw = (W - 160 - gap) / 2
  const bh = 230
  d.stats.slice(0, 6).forEach((s, i) => {
    const x = 80 + (i % 2) * (bw + gap)
    const y = 400 + Math.floor(i / 2) * (bh + gap)
    c.beginPath()
    c.roundRect(x, y, bw, bh, 40)
    c.fillStyle = '#151933'
    c.fill()
    c.lineWidth = 3
    c.strokeStyle = '#262c57'
    c.stroke()
    c.fillStyle = i % 2 === 0 ? d.accent : '#f2f4ff'
    fit(c, s.value, 76, bw - 72)
    c.fillText(s.value, x + 36, y + 120)
    c.fillStyle = '#9aa3c7'
    fit(c, s.label, 34, bw - 72, 500, BODY)
    c.fillText(s.label, x + 36, y + 180)
  })

  if (d.footer) {
    c.fillStyle = '#f2f4ff'
    fit(c, d.footer, 40, W - 160, 600)
    c.fillText(d.footer, 80, 1270)
  }
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Bild konnte nicht erstellt werden.'))), 'image/png'))
}

/** Öffnet das Teilen-Menü des Geräts, sonst wird das Bild gespeichert. */
export async function shareImage(blob: Blob, name: string): Promise<'shared' | 'saved' | 'cancelled'> {
  const file = new File([blob], name, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
  return 'saved'
}
