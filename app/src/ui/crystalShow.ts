import { alpha, badgePath, clamp, crystalNumber, glowOf, loadImage, shatter, sheet, type Tone } from './crystal'

export interface ShowOptions {
  /** Alte und neue Zahl als Text („26“, „62,5“, „5:30“) */
  from: string
  to: string
  fromTone: Tone
  tone: Tone
  /** Ring mit einem Stück je Level bis zum nächsten Rang */
  ring?: { steps: number; filled: number }
  /** Neuer Rang: Die Medaille kommt aus den Splittern, die Zahl steht darunter */
  badge?: number
  /** Einheit unter der Zahl */
  unit?: string
  /** Farben der Funken (gewähltes Konfetti) */
  sparks: readonly string[]
  /** Höhe über dem Text, in die alles passen muss (CSS-Pixel) */
  space: () => number
  /** Reduzierte Bewegung: nur das fertige Bild */
  still: boolean
  onStart: () => void
  onHit: () => void
}

const CRACKS = 0.45
/** Ab hier (Sekunden) zerspringt die alte Zahl */
export const HIT = 1
/** Danach steht das Bild still, das spart Akku */
const REST = 14
const RING = 157
const TAU = Math.PI * 2

const out3 = (t: number) => 1 - (1 - t) ** 3
const back = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2

/** Spielt Bruch und neues Bild auf der Zeichenfläche ab. Rückgabe beendet alles. */
export function playCrystalShow(cv: HTMLCanvasElement, o: ShowOptions, onError: () => void): () => void {
  let raf = 0
  let stopped = false
  let cleanup = () => {}
  const stop = () => {
    stopped = true
    cancelAnimationFrame(raf)
    cleanup()
  }

  const run = async () => {
    const [oldNum, newNum, medal] = await Promise.all([
      crystalNumber(o.from, o.fromTone), crystalNumber(o.to, o.tone), o.badge === undefined ? null : loadImage(badgePath(o.badge)),
    ])
    if (stopped) return
    const g = cv.getContext('2d')!
    const [hi, mid, lo] = o.tone
    const density = Math.min(2.5, window.devicePixelRatio || 1)

    // Alles in Einheiten eines 360 breiten Handys, Nullpunkt ist die Mitte des Bruchs
    const top = o.badge === undefined ? (o.ring ? 172 : 128) : 168
    const bottom = o.badge === undefined ? (o.ring ? 172 : 150) : 246
    let W = 0, H = 0, unit = 1, X = 0, Y = 0
    let bg = sheet(1, 1)
    const layout = () => {
      W = cv.clientWidth
      H = cv.clientHeight
      const space = Math.max(120, o.space())
      unit = Math.min(W / 360, space / (top + bottom + 16), 1.3)
      X = W / 2
      Y = (space - (top + bottom) * unit) / 2 + top * unit
      cv.width = Math.round(W * density)
      cv.height = Math.round(H * density)
      // Lichtkegel und Verlauf nur einmal malen
      bg = sheet(W / 2, H / 2)
      const b = bg.getContext('2d')!
      b.scale(0.5, 0.5)
      b.fillStyle = '#07080f'
      b.fillRect(0, 0, W, H)
      let q = b.createRadialGradient(X, Y, 0, X, Y, Math.max(W * 0.92, 330 * unit))
      q.addColorStop(0, alpha(mid, 0.5))
      q.addColorStop(0.45, alpha(lo, 0.55))
      q.addColorStop(1, alpha(lo, 0))
      b.fillStyle = q
      b.fillRect(0, 0, W, H)
      q = b.createLinearGradient(0, H * 0.58, 0, H)
      q.addColorStop(0, 'rgba(7,8,15,0)')
      q.addColorStop(0.6, 'rgba(7,8,15,0.93)')
      b.fillStyle = q
      b.fillRect(0, 0, W, H)
    }
    layout()

    const fit = (c: HTMLCanvasElement, h: number, w: number) => {
      const s = Math.min(h / c.height, w / c.width)
      return { w: c.width * s, h: c.height * s }
    }
    const maxW = o.ring ? 236 : 292
    const a = fit(oldNum, 205, maxW), n = fit(newNum, o.badge === undefined ? 205 : 84, maxW)
    const numY = o.badge === undefined ? 0 : 199
    const oldGlow = glowOf(oldNum, 14), newGlow = glowOf(newNum, 14), medalGlow = medal && glowOf(medal, 12)
    const shards = o.still ? [] : shatter(oldNum, a.w, a.h, a.w > a.h ? 46 : 36, density)
    const shineNum = sheet(newNum.width, newNum.height), shineMedal = medal && sheet(medal.naturalWidth, medal.naturalHeight)
    const cracks = sheet(a.w * density, a.h * density)
    const dust = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), v: 6 + Math.random() * 16, s: 0.5 + Math.random() * 1.3, p: Math.random() * 6 }))
    const sparks: { x: number; y: number; vx: number; vy: number; t: number; max: number; s: number; c: string }[] = []

    const rays = sheet(700, 700)
    const r = rays.getContext('2d')!
    r.translate(350, 350)
    for (let i = 0; i < 22; i++) {
      const at = (i / 22) * TAU + Math.random() * 0.2, half = 0.03 + Math.random() * 0.09
      const q = r.createRadialGradient(0, 0, 40, 0, 0, 345)
      q.addColorStop(0, alpha(hi, 0.2))
      q.addColorStop(1, alpha(hi, 0))
      r.fillStyle = q
      r.beginPath()
      r.moveTo(0, 0)
      r.arc(0, 0, 345, at - half, at + half)
      r.fill()
    }
    const softRays = glowOf(rays, 2)

    /** Lichtstreifen, der über das Bild wandert (k von 0 bis 1) */
    const shine = (src: CanvasImageSource, dst: HTMLCanvasElement, k: number) => {
      const s = dst.getContext('2d')!, w = dst.width, h = dst.height
      s.globalCompositeOperation = 'source-over'
      s.clearRect(0, 0, w, h)
      s.drawImage(src, 0, 0, w, h)
      s.globalCompositeOperation = 'source-in'
      const x = -h * 0.5 + (w + h) * k
      const q = s.createLinearGradient(x, 0, x + h * 0.34, h * 0.2)
      for (const [at, v] of [[0, 0], [0.42, 0.25], [0.5, 0.9], [0.58, 0.25], [1, 0]]) q.addColorStop(at, `rgba(255,255,255,${v})`)
      s.fillStyle = q
      s.fillRect(0, 0, w, h)
      return dst
    }
    const picture = (img: CanvasImageSource, x: number, y: number, w: number, h: number, size: number, opacity: number) => {
      g.globalAlpha = opacity
      g.drawImage(img, x - (w * size) / 2, y - (h * size) / 2, w * size, h * size)
      g.globalAlpha = 1
    }
    const halo = (gl: ReturnType<typeof glowOf>, srcW: number, x: number, y: number, w: number, size: number, opacity: number) => {
      const k = (w / srcW / gl.scale) * size
      g.globalCompositeOperation = 'lighter'
      picture(gl.canvas, x, y, gl.canvas.width * k, gl.canvas.height * k, 1, clamp(opacity))
      g.globalCompositeOperation = 'source-over'
    }
    const arc = (from: number, to: number, width: number, color: string | CanvasGradient) => {
      g.strokeStyle = color
      g.lineWidth = width
      g.beginPath()
      g.arc(0, 0, RING, from, to)
      g.stroke()
    }
    const drawRing = (t: number, since: number) => {
      const { steps, filled } = o.ring!
      g.lineCap = 'round'
      const fill = g.createLinearGradient(-RING, -RING, RING, RING)
      fill.addColorStop(0, '#fff')
      fill.addColorStop(0.35, hi)
      fill.addColorStop(1, mid)
      for (let i = 0; i < steps; i++) {
        const start = -Math.PI / 2 + (i / steps) * TAU + 0.035, end = -Math.PI / 2 + ((i + 1) / steps) * TAU - 0.035
        arc(start, end, 11, 'rgba(0,0,0,0.4)')
        arc(start, end, 8, 'rgba(255,255,255,0.12)')
        const fresh = i === filled - 1
        const k = i < filled - 1 ? clamp(t / 0.4) : fresh ? out3(clamp((since - 0.55) / 0.5)) : 0
        if (k <= 0) continue
        const to = start + (end - start) * k, power = fresh ? clamp(1.6 - (since - 0.55)) : 0
        // Schein aus breiten, durchsichtigen Strichen statt Schatten: läuft auch auf dem Handy flüssig
        g.globalCompositeOperation = 'lighter'
        for (const [w, v] of [[34, 0.05], [24, 0.09], [15, 0.16]]) arc(start, to, w + power * 12, alpha(mid, v * (1 + power)))
        g.globalCompositeOperation = 'source-over'
        arc(start, to, 8, fill)
        g.strokeStyle = 'rgba(255,255,255,0.6)'
        g.lineWidth = 1.4
        g.beginPath()
        g.arc(0, 0, RING + 1.6, start, to)
        g.stroke()
      }
    }
    const drawCracks = (k: number) => {
      const c = cracks.getContext('2d')!
      c.setTransform(density, 0, 0, density, 0, 0)
      c.globalCompositeOperation = 'source-over'
      c.clearRect(0, 0, a.w, a.h)
      c.lineJoin = 'round'
      for (const s of shards) {
        if (Math.hypot(s.x, s.y) / (Math.max(a.w, a.h) * 0.62) > k) continue
        c.beginPath()
        s.poly.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])))
        c.closePath()
        c.strokeStyle = alpha(o.fromTone[0], 0.8)
        c.lineWidth = 2.6
        c.stroke()
        c.strokeStyle = '#fff'
        c.lineWidth = 1.1
        c.stroke()
      }
      c.globalCompositeOperation = 'destination-in'
      c.drawImage(oldNum, 0, 0, a.w, a.h)
      picture(cracks, 0, 0, a.w, a.h, 1, 1)
    }

    const draw = (t: number, dt: number) => {
      const since = t - HIT, broken = since >= 0
      const shake = o.still ? 0 : broken && since < 0.4 ? (1 - since / 0.4) * 9 : t > CRACKS && !broken ? (t - CRACKS) * 5 : 0
      g.setTransform(density, 0, 0, density, 0, 0)
      g.globalAlpha = 1
      g.globalCompositeOperation = 'source-over'
      g.drawImage(bg, 0, 0, W, H)
      g.translate(X + (Math.random() - 0.5) * shake, Y + (Math.random() - 0.5) * shake)
      g.scale(unit, unit)

      const light = clamp(since / 0.5)
      if (light) {
        g.save()
        g.globalCompositeOperation = 'lighter'
        g.rotate(t * 0.05)
        g.globalAlpha = light * 0.8
        g.drawImage(softRays.canvas, -345, -345, 690, 690)
        g.restore()
      }
      if (o.ring) drawRing(t, since)

      if (!broken) {
        const k = out3(clamp(t / 0.35))
        const size = 0.86 + 0.14 * k + clamp((t - 0.8) / 0.2) * 0.05
        halo(oldGlow, oldNum.width, 0, 0, a.w, size, k * (0.35 + clamp((t - CRACKS) * 1.4) * 0.65))
        picture(oldNum, 0, 0, a.w, a.h, size, k)
        const c = clamp((t - CRACKS) / 0.5)
        if (c > 0) drawCracks(c)
      } else {
        const k = clamp(since / 0.55), size = back(k), seen = clamp(since / 0.12)
        const float = o.still ? 0 : Math.sin(t * 1.5) * 2.5
        // Kurzer Lichtstoß hinter der Zahl, bewusst kein greller Blitz über den ganzen Schirm
        const flash = clamp(1 - since / 0.45)
        if (flash > 0) {
          g.globalCompositeOperation = 'lighter'
          g.globalAlpha = flash * flash * 0.75
          const q = g.createRadialGradient(0, 0, 0, 0, 0, 250)
          q.addColorStop(0, '#fff')
          q.addColorStop(0.25, alpha(hi, 0.8))
          q.addColorStop(0.6, alpha(mid, 0.35))
          q.addColorStop(1, alpha(mid, 0))
          g.fillStyle = q
          g.fillRect(-260, -260, 520, 520)
          g.globalAlpha = 1
          g.globalCompositeOperation = 'source-over'
        }
        for (const delay of [0, 0.12]) {
          const w = clamp((since - delay) / 0.75)
          if (w <= 0 || w >= 1) continue
          g.strokeStyle = alpha(hi, (1 - w) * 0.8)
          g.lineWidth = (1 - w) * 9
          g.beginPath()
          g.arc(0, 0, 40 + out3(w) * 300, 0, TAU)
          g.stroke()
        }
        const sweep = (delay: number, every: number, time: number) => (o.still || since < delay ? -1 : ((since - delay) % every) / time)
        const inside = (v: number) => v > 0 && v < 1
        if (medal && shineMedal && medalGlow) {
          const s = 0.3 + 0.7 * size
          halo(medalGlow, medal.naturalWidth, 0, float, 330, s, seen * (0.55 + clamp(1 - since) * 0.45))
          picture(medal, 0, float, 330, 330, s, seen)
          const sw = sweep(0.55, 5, 0.95)
          if (inside(sw)) picture(shine(medal, shineMedal, sw), 0, float, 330, 330, 1, 0.8)
          const z = clamp((since - 0.35) / 0.45)
          if (z > 0) {
            halo(newGlow, newNum.width, 0, numY, n.w, 1, z * 0.7)
            picture(newNum, 0, numY, n.w, n.h, 2 - back(z), clamp(z * 2))
          }
        } else {
          const s = 0.45 + 0.55 * size
          halo(newGlow, newNum.width, 0, float, n.w, s, seen * (0.55 + clamp(1 - since) * 0.45))
          picture(newNum, 0, float, n.w, n.h, s, seen)
          const sw = sweep(0.5, 4.5, 0.9)
          if (inside(sw)) picture(shine(newNum, shineNum, sw), 0, float, n.w, n.h, 1, 0.85)
        }
        if (o.unit) {
          g.globalAlpha = clamp((since - 0.4) / 0.4)
          g.fillStyle = hi
          g.font = `600 28px ${getComputedStyle(document.documentElement).getPropertyValue('--font-head') || 'sans-serif'}`
          g.textAlign = 'center'
          g.fillText(o.unit, 0, n.h / 2 + 40)
          g.globalAlpha = 1
        }
        for (const s of shards) {
          const left = clamp(1.5 - since * 1.05)
          if (left <= 0) break
          s.vy += 520 * dt
          s.x += s.vx * dt
          s.y += s.vy * dt
          s.turn += s.spin * dt
          s.flip += s.flipSpeed * dt
          s.size += s.grow * dt
          g.save()
          g.translate(s.x, s.y)
          g.rotate(s.turn)
          g.scale(s.size * (0.25 + 0.75 * Math.abs(Math.cos(s.flip))), s.size)
          picture(s.img, 0, 0, s.w, s.h, 1, left)
          g.restore()
        }
        g.globalCompositeOperation = 'lighter'
        g.lineCap = 'round'
        for (const p of sparks) {
          p.t += dt
          if (p.t > p.max) continue
          p.vx *= 0.965
          p.vy = p.vy * 0.965 + 3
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
      }
      // Staub im Licht, über die ganze Fläche
      g.setTransform(density, 0, 0, density, 0, 0)
      g.globalCompositeOperation = 'lighter'
      g.fillStyle = hi
      for (const d of dust) {
        d.y -= (d.v * dt) / H
        if (d.y < 0) d.y = 0.8
        g.globalAlpha = 0.25 + 0.25 * Math.sin(t * 1.3 + d.p)
        g.beginPath()
        g.arc(d.x * W, d.y * H, d.s, 0, TAU)
        g.fill()
      }
    }

    let start = 0, last = 0, hit = false
    const frame = (now: number) => {
      if (!start) start = last = now
      const t = (now - start) / 1000
      const dt = Math.min(0.033, (now - last) / 1000)
      last = now
      if (!hit && t >= HIT) {
        hit = true
        const colors = [hi, mid, '#ffffff', ...o.sparks]
        for (let i = 0; i < 110; i++) {
          const at = Math.random() * TAU, v = 80 + Math.random() ** 2 * 620
          sparks.push({ x: 0, y: 0, vx: Math.cos(at) * v, vy: Math.sin(at) * v, t: 0, max: 0.5 + Math.random() * 1.1, s: 0.8 + Math.random() * 1.8, c: colors[i % colors.length] })
        }
        o.onHit()
      }
      draw(t, dt)
      if (t < REST) raf = requestAnimationFrame(frame)
    }
    const resize = () => {
      layout()
      if (o.still) draw(9, 0)
      else if (last && last - start > REST * 1000) draw(REST, 0)
    }
    window.addEventListener('resize', resize)
    cleanup = () => window.removeEventListener('resize', resize)

    o.onStart()
    if (o.still) {
      draw(9, 0)
      o.onHit()
    } else raf = requestAnimationFrame(frame)
  }
  run().catch((e) => {
    console.warn('Kristallbild nicht möglich', e)
    if (!stopped) onError()
  })
  return stop
}
