import { alpha, clamp, glowOf, sheet } from './crystal'

/** Gemeinsame Bausteine für die gezeichneten Szenen (Kiste öffnen, Ziel geschafft). */

export const TAU = Math.PI * 2
export const out3 = (t: number) => 1 - (1 - t) ** 3
/** Schießt kurz über das Ziel hinaus und federt zurück */
export const back = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2

/** Form eines Bildes, ganz in einer Farbe */
export function tinted(src: HTMLImageElement | HTMLCanvasElement, color: string): HTMLCanvasElement {
  const out = sheet(src.width, src.height)
  const g = out.getContext('2d')!
  g.drawImage(src, 0, 0)
  g.globalCompositeOperation = 'source-in'
  g.fillStyle = color
  g.fillRect(0, 0, out.width, out.height)
  return out
}

/** Weicher Lichtfleck. Einmal gemalt, danach nur noch vergrößert: das spart auf dem Handy viel Rechenzeit. */
export function orb(stops: readonly (readonly [number, string])[]): HTMLCanvasElement {
  const out = sheet(256, 256)
  const g = out.getContext('2d')!
  const q = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (const [at, c] of stops) q.addColorStop(at, c)
  g.fillStyle = q
  g.fillRect(0, 0, 256, 256)
  return out
}

/** Lichtstrahlen mit weichen Kanten, 690 Einheiten breit zu zeichnen */
export function rays(colors: readonly string[], n: number): HTMLCanvasElement {
  const out = sheet(700, 700)
  const g = out.getContext('2d')!
  g.translate(350, 350)
  for (let i = 0; i < n; i++) {
    const c = colors[i % colors.length], at = (i / n) * TAU + Math.random() * 0.2, half = 0.03 + Math.random() * 0.08
    const q = g.createRadialGradient(0, 0, 30, 0, 0, 345)
    q.addColorStop(0, alpha(c, 0.26))
    q.addColorStop(1, alpha(c, 0))
    g.fillStyle = q
    g.beginPath()
    g.moveTo(0, 0)
    g.arc(0, 0, 345, at - half, at + half)
    g.fill()
  }
  return glowOf(out, 1.5).canvas
}

/** Lichtstreifen, der über ein Bild wandert (k von 0 bis 1) */
export function shine(src: CanvasImageSource, dst: HTMLCanvasElement, k: number): HTMLCanvasElement {
  const s = dst.getContext('2d')!, w = dst.width, h = dst.height
  s.globalCompositeOperation = 'source-over'
  s.clearRect(0, 0, w, h)
  s.drawImage(src, 0, 0, w, h)
  s.globalCompositeOperation = 'source-in'
  const x = -h * 0.5 + (w + h) * k
  const q = s.createLinearGradient(x, 0, x + h * 0.34, h * 0.2)
  for (const [at, v] of [[0, 0], [0.42, 0.2], [0.5, 0.85], [0.58, 0.2], [1, 0]]) q.addColorStop(at, `rgba(255,255,255,${v})`)
  s.fillStyle = q
  s.fillRect(0, 0, w, h)
  return dst
}

/** Bild mittig zeichnen */
export function put(g: CanvasRenderingContext2D, img: CanvasImageSource, x: number, y: number, w: number, h: number, opacity = 1) {
  if (opacity <= 0) return
  g.globalAlpha = Math.min(1, opacity)
  g.drawImage(img, x - w / 2, y - h / 2, w, h)
  g.globalAlpha = 1
}
/** Dasselbe als Licht, das den Hintergrund aufhellt */
export function light(g: CanvasRenderingContext2D, img: CanvasImageSource, x: number, y: number, w: number, h: number, opacity = 1) {
  g.globalCompositeOperation = 'lighter'
  put(g, img, x, y, w, h, opacity)
  g.globalCompositeOperation = 'source-over'
}
/** Schein um ein Bild, das `width` breit gezeichnet wird */
export function halo(g: CanvasRenderingContext2D, glow: ReturnType<typeof glowOf>, srcWidth: number, x: number, y: number, width: number, opacity: number) {
  const k = width / srcWidth / glow.scale
  light(g, glow.canvas, x, y, glow.canvas.width * k, glow.canvas.height * k, opacity)
}

/** Druckwelle: k von 0 bis 1 */
export function wave(g: CanvasRenderingContext2D, x: number, y: number, k: number, reach: number, color: string) {
  if (k <= 0 || k >= 1) return
  g.strokeStyle = alpha(color, (1 - k) * 0.8)
  g.lineWidth = (1 - k) * 8
  g.beginPath()
  g.arc(x, y, 30 + out3(k) * reach, 0, TAU)
  g.stroke()
}

/** Funken als kurze Leuchtstriche */
export class SparkField {
  private list: { x: number; y: number; vx: number; vy: number; t: number; max: number; s: number; c: string }[] = []

  burst(x: number, y: number, n: number, colors: readonly string[], power: number, up = 0) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = (60 + Math.random() ** 2 * 620) * power
      this.list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up * Math.random(), t: 0, max: 0.5 + Math.random() * 1.1, s: 0.8 + Math.random() * 1.8, c: colors[i % colors.length] })
    }
  }
  /** Ein Funke fliegt von außen auf den Punkt zu */
  suck(x: number, y: number, color: string) {
    const a = Math.random() * TAU
    this.list.push({ x: x + Math.cos(a) * 190, y: y + Math.sin(a) * 190, vx: -Math.cos(a) * 520, vy: -Math.sin(a) * 520, t: 0, max: 0.38, s: 1.4, c: color })
  }
  draw(g: CanvasRenderingContext2D, dt: number) {
    if (!this.list.length) return
    this.list = this.list.filter((p) => (p.t += dt) <= p.max)
    g.globalCompositeOperation = 'lighter'
    g.lineCap = 'round'
    const slow = 0.965 ** (dt * 60)
    for (const p of this.list) {
      p.vx *= slow
      p.vy = p.vy * slow + 180 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      g.globalAlpha = 1 - p.t / p.max
      g.strokeStyle = p.c
      g.lineWidth = p.s
      g.beginPath()
      g.moveTo(p.x, p.y)
      g.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04)
      g.stroke()
    }
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
  }
}

/** Staub im Licht, über die ganze Fläche (in Bildschirmpunkten) */
export function dustField(n = 32) {
  const list = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), v: 6 + Math.random() * 16, s: 0.5 + Math.random() * 1.2, p: Math.random() * 6 }))
  return (g: CanvasRenderingContext2D, W: number, H: number, t: number, dt: number, color: string, power = 0.2) => {
    g.globalCompositeOperation = 'lighter'
    g.fillStyle = color
    for (const d of list) {
      d.y -= (d.v * dt) / H
      if (d.y < 0) d.y = 0.85
      g.globalAlpha = clamp(power + 0.2 * Math.sin(t * 1.3 + d.p))
      g.beginPath()
      g.arc(d.x * W, d.y * H, d.s, 0, TAU)
      g.fill()
    }
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
  }
}

export interface Loop {
  stop: () => void
  /** Nach einer Größenänderung noch einmal kurz weiterzeichnen */
  wake: () => void
}

/**
 * Bildschleife mit eigener Uhr. Ruckelt das Handy oder liegt die App kurz im Hintergrund, macht die Szene
 * Pause, statt zu springen: So wird kein Moment verschluckt.
 */
export function startLoop(draw: (dt: number) => /* weiter? */ boolean, onError: (e: unknown) => void): Loop {
  let raf = 0, last = 0, stopped = false, awake = 0
  const frame = (now: number) => {
    raf = 0
    if (stopped) return
    const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0
    last = now
    awake -= dt
    let more = false
    try {
      more = draw(dt)
    } catch (e) {
      stopped = true
      onError(e)
      return
    }
    if (more || awake > 0) raf = requestAnimationFrame(frame)
    else last = 0
  }
  raf = requestAnimationFrame(frame)
  return {
    stop: () => { stopped = true; cancelAnimationFrame(raf) },
    wake: () => { awake = 1; if (!raf && !stopped) raf = requestAnimationFrame(frame) },
  }
}
