import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'

export interface SparksHandle {
  /** Explosion ab einem Punkt (Anteil der Fläche) */
  burst: (n: number, colors: readonly string[], x: number, y: number, power?: number) => void
  /** Funken werden zum Punkt hingesogen */
  suck: (n: number, colors: readonly string[], x: number, y: number) => void
}

interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number; r: number; color: string; g: number; drag: number }
const MAX = 520

/** Leuchtende Funken mit Schweif. */
export function Sparks({ ref }: { ref?: Ref<SparksHandle> }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const list = useRef<Spark[]>([])

  useImperativeHandle(ref, () => ({
    burst: (n, colors, x, y, power = 1) => {
      const el = canvas.current
      if (!el) return
      for (let i = 0; i < n && list.current.length < MAX; i++) {
        const a = Math.random() * Math.PI * 2
        const v = (120 + Math.random() ** 0.7 * 780) * power
        list.current.push({
          x: el.clientWidth * x, y: el.clientHeight * y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140 * power,
          age: 0, life: 0.7 + Math.random() * 1.3 * power, r: 1.2 + Math.random() * 2.6, color: colors[i % colors.length], g: 420, drag: 1.9,
        })
      }
    },
    suck: (n, colors, x, y) => {
      const el = canvas.current
      if (!el) return
      const cx = el.clientWidth * x, cy = el.clientHeight * y
      for (let i = 0; i < n && list.current.length < MAX; i++) {
        const a = Math.random() * Math.PI * 2
        const d = 130 + Math.random() * 190
        const life = 0.35 + Math.random() * 0.4
        list.current.push({
          x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, vx: (-Math.cos(a) * d) / life, vy: (-Math.sin(a) * d) / life,
          age: 0, life, r: 1 + Math.random() * 1.8, color: colors[i % colors.length], g: 0, drag: 0,
        })
      }
    },
  }))

  useEffect(() => {
    const el = canvas.current!
    const g = el.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    el.width = el.clientWidth * dpr
    el.height = el.clientHeight * dpr
    g.scale(dpr, dpr)
    g.lineCap = 'round'
    let raf = 0
    let last = performance.now()
    let dirty = false
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      raf = requestAnimationFrame(tick)
      if (!list.current.length && !dirty) return
      dirty = list.current.length > 0
      g.globalCompositeOperation = 'source-over'
      g.clearRect(0, 0, el.clientWidth, el.clientHeight)
      g.globalCompositeOperation = 'lighter' // übereinander wird es heller, wie echtes Licht
      list.current = list.current.filter((p) => (p.age += dt) < p.life)
      for (const p of list.current) {
        const keep = Math.exp(-p.drag * dt)
        p.vx *= keep
        p.vy = p.vy * keep + p.g * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        const rest = 1 - p.age / p.life
        g.strokeStyle = p.color
        g.globalAlpha = rest * 0.35
        g.lineWidth = p.r * 3.4
        g.beginPath()
        g.moveTo(p.x, p.y)
        g.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03)
        g.stroke()
        g.globalAlpha = rest
        g.lineWidth = p.r
        g.stroke()
      }
      g.globalAlpha = 1
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return <canvas ref={canvas} className="coin-rain" aria-hidden="true" />
}
