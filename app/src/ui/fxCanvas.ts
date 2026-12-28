/** Strahlen, aufsteigende Funken und Konfetti auf einer Zeichenfläche. */
interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; color: string; gravity: number; confetti: boolean }

export interface Sparks {
  /** Hintergrund in dieser Farbe (#rrggbb), null schaltet ihn aus. `y`: Mitte der Strahlen, Anteil der Höhe */
  ambient: (color: string | null, y?: number) => void
  /** Ausbruch an einem Punkt in Fensterkoordinaten */
  burst: (x: number, y: number, colors: string[], n?: number, confetti?: boolean) => void
  stop: () => void
}

export function sparks(canvas: HTMLCanvasElement): Sparks {
  const g = canvas.getContext('2d')!
  let list: Spark[] = []
  let back: { color: string; y: number } | null = null
  let w = 0, h = 0, last = 0, frame = 0
  const loop = (t: number) => {
    const box = canvas.getBoundingClientRect()
    if (box.width !== w || box.height !== h) {
      const d = Math.min(2, devicePixelRatio || 1)
      w = box.width
      h = box.height
      canvas.width = w * d
      canvas.height = h * d
      g.setTransform(d, 0, 0, d, 0, 0)
    }
    const dt = Math.min(0.05, (t - last) / 1000 || 0)
    last = t
    g.clearRect(0, 0, w, h)
    g.save()
    g.globalCompositeOperation = 'lighter'
    if (back) {
      g.save()
      g.translate(w / 2, h * back.y)
      g.rotate(t / 9000)
      const shade = g.createRadialGradient(0, 0, 20, 0, 0, h * 0.62)
      shade.addColorStop(0, `${back.color}2e`)
      shade.addColorStop(1, `${back.color}00`)
      g.fillStyle = shade
      for (let i = 0; i < 14; i++) {
        g.beginPath()
        g.moveTo(0, 0)
        g.arc(0, 0, h * 0.62, i * 0.4488, i * 0.4488 + 0.17 + 0.05 * Math.sin(t / 700 + i))
        g.fill()
      }
      g.restore()
      if (Math.random() < 0.28) list.push({ x: Math.random() * w, y: h + 6, vx: (Math.random() - 0.5) * 14, vy: -30 - Math.random() * 60, life: 4, max: 4, r: 0.8 + Math.random() * 1.8, color: back.color, gravity: 0, confetti: false })
    }
    list = list.filter((s) => (s.life -= dt) > 0)
    for (const s of list) {
      s.vy += s.gravity * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      g.globalAlpha = Math.min(1, (s.life / s.max) * 1.6)
      g.fillStyle = s.color
      if (s.confetti) {
        g.save()
        g.translate(s.x, s.y)
        g.rotate(s.life * 7)
        g.fillRect(-s.r, -s.r * 0.45, s.r * 2, s.r * 0.9)
        g.restore()
      } else {
        g.beginPath()
        g.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        g.fill()
      }
    }
    g.restore()
    frame = requestAnimationFrame(loop)
  }
  frame = requestAnimationFrame(loop)
  return {
    ambient: (color, y = 0.4) => { back = color ? { color, y } : null },
    burst(x, y, colors, n = 60, confetti = false) {
      const box = canvas.getBoundingClientRect()
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 340, life = 0.6 + Math.random() * 1.1
        list.push({ x: x - box.left, y: y - box.top, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (confetti ? 120 : 0), life, max: life, r: confetti ? 3 + Math.random() * 3 : 1 + Math.random() * 2.6, color: colors[i % colors.length], gravity: confetti ? 420 : 260, confetti })
      }
    },
    stop: () => cancelAnimationFrame(frame),
  }
}
