/** Gemeinsame Zeichenfläche der Bilder zum Teilen: Hochkant, 1080 × 1920, in den Farben der Farbwelt */
export const W = 360
export const H = 640
const SCALE = 3

export interface ShareCanvas {
  g: CanvasRenderingContext2D
  colors: { bg: string; text: string; muted: string; lime: string; glow: string }
  head: string
  body: string
  write: (value: string, x: number, y: number, size: number, fill: string, weight?: number, family?: string, align?: CanvasTextAlign, max?: number) => void
  done: () => Promise<Blob>
}

export async function openShareCanvas(): Promise<ShareCanvas | null> {
  const css = getComputedStyle(document.documentElement)
  const color = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  const bg = color('--bg', '#0c0e1d')
  const glow = color('--heroGlow', '#5b43bd')
  const head = color('--font-head', 'sans-serif')
  const body = color('--font-body', 'sans-serif')
  await document.fonts.ready

  const canvas = document.createElement('canvas')
  canvas.width = W * SCALE
  canvas.height = H * SCALE
  const g = canvas.getContext('2d')
  if (!g) return null
  g.scale(SCALE, SCALE)
  g.imageSmoothingQuality = 'high'

  const back = g.createLinearGradient(0, 0, 0, H * 0.8)
  back.addColorStop(0, color('--hero', '#232a5c'))
  back.addColorStop(1, bg)
  g.fillStyle = back
  g.fillRect(0, 0, W, H)
  const shine = g.createRadialGradient(W * 0.7, 150, 0, W * 0.7, 150, 250)
  shine.addColorStop(0, glow)
  shine.addColorStop(1, `${glow}00`)
  g.fillStyle = shine
  g.fillRect(0, 0, W, H)

  return {
    g, head, body,
    colors: { bg, glow, text: color('--text', '#f2f3ff'), muted: color('--muted', '#a5abd0'), lime: color('--lime', '#c8ff3d') },
    write: (value, x, y, size, fill, weight = 400, family = body, align = 'center', max = W - 48) => {
      g.font = `${weight} ${size}px ${family}`
      g.fillStyle = fill
      g.textAlign = align
      g.fillText(value, x, y, max)
    },
    // toDataURL statt toBlob: toBlob wartet auf Leerlauf und braucht dann oft viele Sekunden
    done: async () => (await fetch(canvas.toDataURL('image/png'))).blob(),
  }
}

/** Bild mit weich auslaufenden Rändern, auf einer Kopie, denn das Original wird wiederverwendet */
export function faded(pic: HTMLCanvasElement, stops: ReadonlyArray<readonly [at: number, opacity: number]>): HTMLCanvasElement {
  const layer = Object.assign(document.createElement('canvas'), { width: pic.width, height: pic.height })
  const f = layer.getContext('2d')!
  f.drawImage(pic, 0, 0)
  f.globalCompositeOperation = 'destination-in'
  const fade = f.createLinearGradient(0, 0, 0, pic.height)
  for (const [at, a] of stops) fade.addColorStop(at, `rgba(0, 0, 0, ${a})`)
  f.fillStyle = fade
  f.fillRect(0, 0, pic.width, pic.height)
  return layer
}
