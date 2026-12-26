import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'

export interface CoinRainHandle {
  /** Wirft Münzen aus einem Punkt (Anteil der Fläche, 0 bis 1) */
  burst: (n: number, x?: number, y?: number, power?: number) => void
}

interface Coin { x: number; y: number; vx: number; vy: number; a: number; va: number; tilt: number; r: number; bounced: number }

const FRAMES = 24
const MAX = 170

/** Drehende Münze, einmal je Blickwinkel vorgezeichnet */
function sprites(r: number): HTMLCanvasElement[] {
  return Array.from({ length: FRAMES }, (_, i) => {
    const c = document.createElement('canvas')
    const s = Math.ceil(r * 2.5)
    c.width = c.height = s
    const g = c.getContext('2d')!
    const cos = Math.cos((Math.PI * i) / FRAMES)
    const w = Math.max(0.07, Math.abs(cos))
    const edge = r * 0.2 * Math.sqrt(1 - cos * cos) * (cos >= 0 ? 1 : -1)
    g.translate(s / 2, s / 2)
    // Rand
    g.fillStyle = '#8f4d00'
    for (let k = 0; k <= 5; k++) {
      g.beginPath()
      g.ellipse((edge * k) / 5, 0, r * w, r, 0, 0, Math.PI * 2)
      g.fill()
    }
    // Vorderseite, je nach Winkel heller
    const lit = 0.55 + 0.45 * Math.abs(cos)
    const f = g.createLinearGradient(-r * w, -r, r * w, r)
    f.addColorStop(0, '#fff7b8')
    f.addColorStop(0.35, lit > 0.8 ? '#ffd02e' : '#ffbd14')
    f.addColorStop(0.7, '#f59b00')
    f.addColorStop(1, '#a85a00')
    g.fillStyle = f
    g.beginPath()
    g.ellipse(0, 0, r * w, r, 0, 0, Math.PI * 2)
    g.fill()
    g.save()
    g.scale(w, 1)
    g.strokeStyle = '#b86a00'
    g.lineWidth = r * 0.09
    g.beginPath()
    g.arc(0, 0, r * 0.76, 0, Math.PI * 2)
    g.stroke()
    g.lineCap = 'round'
    for (const [col, off] of [['#9a5200', r * 0.06], ['#fff3ae', 0]] as const) {
      g.strokeStyle = col
      g.lineWidth = r * 0.17
      g.beginPath()
      g.moveTo(-r * 0.42 + off, -r * 0.08 + off)
      g.quadraticCurveTo(off, -r * 0.62 + off, r * 0.42 + off, -r * 0.08 + off)
      g.moveTo(off, -r * 0.34 + off)
      g.lineTo(off, r * 0.48 + off)
      g.stroke()
    }
    g.restore()
    // Glanzlicht
    g.strokeStyle = 'rgba(255,255,255,.85)'
    g.lineWidth = r * 0.1 * Math.max(0.4, w)
    g.lineCap = 'round'
    g.beginPath()
    g.ellipse(0, 0, r * 0.88 * w, r * 0.88, 0, Math.PI * 1.05, Math.PI * 1.42)
    g.stroke()
    return c
  })
}

/** Münzregen mit Schwerkraft, Abprallen und einem Haufen, der am Boden liegen bleibt. */
export function CoinRain({ ref, onLand }: { ref?: Ref<CoinRainHandle>; onLand?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const coins = useRef<Coin[]>([])
  const land = useRef(onLand)
  useEffect(() => {
    land.current = onLand
  })

  useImperativeHandle(ref, () => ({
    burst: (n, x = 0.5, y = 0.45, power = 1) => {
      const el = canvas.current
      if (!el) return
      const w = el.clientWidth, h = el.clientHeight
      for (let i = 0; i < n && coins.current.length < MAX; i++) {
        coins.current.push({
          x: w * x + (Math.random() - 0.5) * 40, y: h * y,
          vx: (Math.random() - 0.5) * 560 * power, vy: -(260 + Math.random() * 520) * power,
          a: Math.random() * FRAMES, va: 14 + Math.random() * 26, tilt: (Math.random() - 0.5) * 1.2,
          r: 0.72 + Math.random() * 0.45, bounced: 0,
        })
      }
    },
  }))

  useEffect(() => {
    const el = canvas.current!
    const g = el.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = el.clientWidth, h = el.clientHeight
    el.width = w * dpr
    el.height = h * dpr
    const R = 15
    const art = sprites(R * dpr)
    // Liegende Münzen kommen auf eine eigene Fläche, so bleibt jeder Frame günstig
    const pile = document.createElement('canvas')
    pile.width = el.width
    pile.height = el.height
    const pg = pile.getContext('2d')!
    const COL = 9
    const height = new Float32Array(Math.ceil(w / COL) + 2)
    let raf = 0
    let last = performance.now()
    const stamp = (c: CanvasRenderingContext2D, k: Coin, frame: number, tilt: number) => {
      const img = art[((Math.floor(frame) % FRAMES) + FRAMES) % FRAMES]
      const s = img.width * k.r
      c.save()
      c.translate(k.x * dpr, k.y * dpr)
      c.rotate(tilt)
      c.drawImage(img, -s / 2, -s / 2, s, s)
      c.restore()
    }
    const tick = (now: number) => {
      // In kleinen Schritten rechnen: auch bei wenigen Bildern je Sekunde fällt alles gleich schnell
      const span = Math.min(0.25, (now - last) / 1000)
      last = now
      const steps = Math.max(1, Math.ceil(span / 0.02))
      for (let i = 0; i < steps; i++) coins.current = coins.current.filter((k) => move(k, span / steps))
      g.clearRect(0, 0, el.width, el.height)
      g.drawImage(pile, 0, 0)
      for (const k of coins.current) stamp(g, k, k.a, k.tilt)
      raf = requestAnimationFrame(tick)
    }
    /** Ein Rechenschritt. false = liegt jetzt auf dem Haufen */
    const move = (k: Coin, dt: number): boolean => {
        k.vy += 1750 * dt
        k.x += k.vx * dt
        k.y += k.vy * dt
        k.a += k.va * dt
        if (k.x < R || k.x > w - R) {
          k.vx *= -0.6
          k.x = Math.min(w - R, Math.max(R, k.x))
        }
        const col = Math.min(height.length - 1, Math.max(0, Math.round(k.x / COL)))
        const floor = h - 8 - height[col]
        if (k.y > floor && k.vy > 0) {
          k.y = floor
          if (k.bounced < 2 && k.vy > 260) {
            k.bounced++
            k.vy *= -0.36
            k.vx *= 0.6
            land.current?.()
          } else {
            // Liegen bleiben: flach gekippt, der Haufen wächst an dieser Stelle
            pg.save()
            pg.translate(k.x * dpr, k.y * dpr)
            pg.rotate(k.tilt * 0.35)
            pg.scale(1, 0.46)
            const img = art[k.vx > 0 ? 1 : 2]
            const s = img.width * k.r
            pg.fillStyle = '#7d4200'
            pg.beginPath()
            pg.ellipse(0, 7 * dpr, R * k.r * dpr, R * k.r * dpr, 0, 0, Math.PI * 2)
            pg.fill()
            pg.drawImage(img, -s / 2, -s / 2, s, s)
            pg.restore()
            for (let d = -2; d <= 2; d++) if (height[col + d] !== undefined) height[col + d] = Math.min(h * 0.13, height[col + d] + 3.4 - Math.abs(d))
            return false
          }
        }
        return true
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return <canvas ref={canvas} className="coin-rain" aria-hidden="true" />
}
