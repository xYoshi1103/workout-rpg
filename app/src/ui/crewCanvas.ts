import { ORES } from '../config/mine'
import { formatMoney } from '../game/money'

/** Zeichnet den Stollen der Kumpel: Figuren und Erzblöcke sind gerenderte Bilder, Effekte entstehen hier. */
export interface CrewScene { levels: readonly number[]; ores: readonly number[]; counts: readonly number[]; asleep: boolean; slot: boolean }

const GEAR = ['#c99a5a', '#ffd23f', '#ff7a3d', '#4aa8ff', '#b36bff', '#ff4d8d']
// Bild der Schlagbewegung nach Phase: halten, ausholen, zuschlagen
const FRAMES = [[0.12, 4], [0.22, 3], [0.34, 2], [0.5, 0], [0.82, 1], [0.87, 0], [0.91, 2], [0.95, 3], [1, 4]]
const HIT = 0.95
// Bei teurem Erz ist es weniger als ein Stück am Tag, dann zählt die Wartezeit
const perDay = (n = 0) => (n > 0 && n < 1
  ? `1 in ${Math.ceil(1 / n)} Tagen`
  : `+${n < 10 ? n.toLocaleString('de-DE', { maximumFractionDigits: 1 }) : formatMoney(n, 1)}/Tag`)
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

interface Worker { phase: number; hp: number; bounce: number; born: number }
interface Spark { x: number; y: number; vx: number; vy: number; c: string; r: number; life: number }
interface Label { x: number; y: number; ore: number; text: string; c: string; life: number; size: number }
interface Flyer { x: number; y: number; ore: number; t: number; s: number }

export function crewCanvas(canvas: HTMLCanvasElement, still: boolean, onSound: (kind: 'hit' | 'break', ore: number) => void) {
  const g = canvas.getContext('2d')!
  const cache = new Map<string, HTMLImageElement>()
  const pic = (path: string, x: number, y: number, w: number, h = w) => {
    let i = cache.get(path)
    if (!i) {
      i = new Image()
      i.src = import.meta.env.BASE_URL + path
      cache.set(path, i)
    }
    if (i.complete && i.naturalWidth) g.drawImage(i, x, y, w, h)
  }
  let W = 0, H = 0
  const size = () => {
    const box = canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1)
    W = box.width
    H = box.height
    canvas.width = Math.round(W * k)
    canvas.height = Math.round(H * k)
    g.setTransform(k, 0, 0, k, 0, 0)
  }
  size()

  const workers: Worker[] = []
  let sparks: Spark[] = [], flyers: Flyer[] = [], labels: Label[] = []
  let first = true

  const round = (x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill() }
  const glow = (x: number, y: number, r: number, color: string) => {
    const l = g.createRadialGradient(x, y, 0, x, y, r)
    l.addColorStop(0, color)
    l.addColorStop(1, color.slice(0, 7) + '00')
    g.fillStyle = l
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const beam = (y: number, s: number) => {
    const h = Math.max(7, 26 * s)
    round(0, y + h, W, h * 0.7, 0, '#00000066')
    const wood = g.createLinearGradient(0, y, 0, y + h)
    wood.addColorStop(0, '#c08a52')
    wood.addColorStop(0.18, '#8a5a30')
    wood.addColorStop(1, '#3c2413')
    round(0, y, W, h, 0, wood)
    round(0, y, W, 1.2, 0, '#ffffff2e')
    for (let x = 34; x < W; x += 92) round(x, y, 2, h, 0, '#00000055')
    for (let x = 20; x < W; x += 92) round(x, y + h * 0.42, h * 0.26, h * 0.26, h, '#b9bfcc')
  }

  return {
    size,
    draw(now: number, dt: number, scene: CrewScene) {
      const { levels, asleep } = scene
      while (workers.length < levels.length) {
        const i = workers.length
        // Neue plumpsen herein, die vorhandenen stehen schon da
        workers.push({ phase: rnd(i + 7), hp: Math.floor(rnd(i + 2) * 4), bounce: 0, born: first ? 0 : now })
      }
      workers.length = levels.length
      first = false

      g.clearRect(0, 0, W, H)
      round(0, 0, W, H, 0, '#07050f26')
      if (!still) {
        for (let i = 0; i < 28; i++) {
          const t = (now / (9000 + rnd(i) * 9000) + rnd(i + 3)) % 1
          g.globalAlpha = Math.sin(t * Math.PI) * 0.5
          round(rnd(i + 5) * W + Math.sin(t * 6 + i) * 12, H - t * H, 2.4, 2.4, 2, '#ffe9b0')
        }
        g.globalAlpha = 1
      }

      const n = Math.max(1, levels.length + (scene.slot ? 1 : 0))
      const cols = n <= 2 ? n : n <= 8 ? 2 : n <= 18 ? 3 : n <= 28 ? 4 : 5
      const rows = Math.ceil(n / cols)
      const cw = W / cols, ch = Math.min(H / rows, cw * 1.02), top = (H - ch * rows) / 2
      const s = Math.min(cw / 226, ch / 222)
      for (let r = 0; r < rows; r++) beam(top + r * ch + ch / 2 + 90 * s, s)

      for (let i = 0; i < n; i++) {
        const cx = (i % cols) * cw + cw / 2, floor = top + Math.floor(i / cols) * ch + ch / 2 + 94 * s
        // Bildkoordinaten 256 x 256: Füße bei y 242, Kumpel um x 110, Block um x 205
        const ox = cx - 148 * s, oy = floor - 242 * s
        const m = workers[i]
        if (!m) {
          g.save()
          g.translate(cx, floor - 95 * s)
          glow(0, 0, 120 * s, '#ffc93333')
          g.setLineDash([18 * s, 14 * s])
          g.strokeStyle = '#ffd45acc'
          g.lineWidth = 2
          g.beginPath()
          g.roundRect(-70 * s, -80 * s, 140 * s, 160 * s, 28 * s)
          g.stroke()
          g.setLineDash([])
          g.fillStyle = '#ffe08a'
          g.font = `800 ${Math.max(18, 70 * s)}px system-ui`
          g.textAlign = 'center'
          g.textBaseline = 'middle'
          g.fillText('+', 0, 0)
          g.restore()
          continue
        }
        const lvl = levels[i], ore = scene.ores[i] ?? 0, colors = ORES[ore].colors
        const moving = !asleep && !still
        const before = m.phase % 1
        if (moving) m.phase += dt * (0.7 + lvl * 0.1)
        const p = m.phase % 1
        const age = Math.min(1, (now - m.born) / 450), drop = still ? 0 : (1 - age) * (1 - age) * -90 * s
        m.bounce *= 0.82
        if (lvl >= 3) glow(ox + 110 * s, oy + 160 * s, 110 * s, GEAR[lvl] + '44')
        g.fillStyle = '#00000077'
        g.beginPath()
        g.ellipse(ox + 108 * s, floor, 52 * s, 9 * s, 0, 0, 7)
        g.ellipse(ox + 207 * s, floor, 48 * s, 9 * s, 0, 0, 7)
        g.fill()
        const bw = 132 * s * (1 + m.bounce * 0.012)
        pic(`block/o${ore}-${Math.min(3, m.hp)}.webp`, ox + (207 + m.bounce * 1.6) * s - bw / 2, floor - bw * 0.91, bw)
        pic(`kumpel/k${lvl}-${asleep ? 's' : FRAMES.find((f) => p < f[0])![1]}.webp`, ox, oy + drop, 256 * s)
        if (!asleep) glow(ox + 150 * s, oy + 82 * s + drop, 40 * s, '#ffe9a044')

        if (moving && before < HIT && p >= HIT) {
          m.hp++
          m.bounce = 5
          const x = ox + 180 * s, y = floor - 62 * s
          glow(x, y, 34 * s, '#ffffffcc')
          for (let k = 0; k < 9; k++) {
            const a = Math.random() * 6.28, v = (2 + Math.random() * 4) * s * 2
            sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, c: k % 2 ? colors[3] : '#fff3c0', r: (1.5 + Math.random() * 3) * s, life: 0.3 })
          }
          onSound('hit', ore)
          if (m.hp >= 4) {
            m.hp = 0
            const bx = ox + 207 * s, by = floor - 60 * s
            for (let k = 0; k < 16; k++) sparks.push({ x: bx, y: by, vx: (Math.random() - 0.5) * 32 * s, vy: (-Math.random() * 12 - 2) * s * 2, c: k % 3 ? colors[2] : colors[3], r: (3 + Math.random() * 7) * s, life: 0.7 })
            flyers.push({ x: bx, y: by, ore, t: 0, s: Math.max(22, 62 * s) })
            // So viel Erz schürft er am Tag: je Block wären es nur Bruchteile
            labels.push({ x: bx, y: by - 45 * s, ore, text: perDay(scene.counts[i]), c: colors[3], life: 1.2, size: Math.max(11, 30 * s) })
            onSound('break', ore)
          }
        }
        // Ohne Bewegung zerbricht nichts, der Ertrag steht dann fest am Block
        if (still && !asleep) labels.push({ x: ox + 207 * s, y: floor - 105 * s, ore, text: perDay(scene.counts[i]), c: colors[3], life: 1, size: Math.max(11, 30 * s) })
        if (asleep && i % 2 === 0) {
          const z = still ? 0.3 : (now / 1600 + i * 0.3) % 1
          g.globalAlpha = 1 - z
          g.fillStyle = '#dfe5ff'
          g.font = `800 ${(22 + z * 18) * s}px system-ui`
          g.textAlign = 'center'
          g.textBaseline = 'alphabetic'
          g.fillText('z', ox + (70 - z * 30) * s, oy + (70 - z * 50) * s)
          g.globalAlpha = 1
        }
      }

      for (const p of sparks) {
        p.x += p.vx
        p.y += p.vy
        p.vy += 0.35
        p.life -= dt
        g.globalAlpha = Math.max(0, Math.min(1, p.life * 3))
        round(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2, p.r * 0.4, p.c)
      }
      g.globalAlpha = 1
      sparks = sparks.filter((p) => p.life > 0).slice(-500)
      g.textAlign = 'center'
      g.textBaseline = 'alphabetic'
      g.lineJoin = 'round'
      for (const l of labels) {
        if (!still) {
          l.y -= 26 * dt
          l.life -= dt
        }
        g.globalAlpha = Math.max(0, Math.min(1, l.life * 1.8))
        g.font = `900 ${l.size}px system-ui`
        g.lineWidth = 3.5
        g.strokeStyle = '#100a1cdd'
        // Am Rand nach innen rücken, sonst wird der Text abgeschnitten
        const icon = l.size * 1.25, half = g.measureText(l.text).width / 2
        const x = Math.min(Math.max(l.x, half + icon + 4), W - half - 4)
        g.strokeText(l.text, x, l.y)
        g.fillStyle = l.c
        g.fillText(l.text, x, l.y)
        pic(`erze/${ORES[l.ore].id}.webp`, x - half - icon, l.y - icon * 0.82, icon)
      }
      g.globalAlpha = 1
      labels = still ? [] : labels.filter((l) => l.life > 0).slice(-40)
      // Erze fliegen nach oben links zum Gold
      for (const f of flyers) {
        f.t += dt * 1.3
        const k = f.t * f.t, w = f.s * (1 - f.t * 0.45)
        pic(`erze/${ORES[f.ore].id}.webp`, f.x + (30 - f.x) * k - w / 2, f.y + (-20 - f.y) * k - Math.sin(Math.min(1, f.t) * Math.PI) * 40 - w / 2, w)
      }
      flyers = flyers.filter((f) => f.t < 1).slice(-40)
      if (asleep) round(0, 0, W, H, 0, '#0a0c2a66')
    },
  }
}
