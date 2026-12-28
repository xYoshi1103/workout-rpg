/** Zeichnet den Schacht der Tiefenbohrung: Gestein, Bohrer, Funken, Einsturz. */
export type DiveState = 'idle' | 'run' | 'won' | 'crash'

/** Gesteinsschichten: oben, unten, Erz, Glanz */
const LAYERS = [['#3a2a20', '#241912', '#2b2b31', '#8b8f9c'], ['#34353f', '#1f2028', '#d8844a', '#ffb277'], ['#2b3040', '#191c28', '#ffd23f', '#fff1a8'], ['#22284a', '#12152b', '#52e6ff', '#d8fbff'], ['#2e1d4a', '#170f2b', '#d77bff', '#f4d8ff'], ['#3a1220', '#1c0810', '#ff3d62', '#ffc2cc']]
export const tierOf = (mult: number) => (mult < 1.3 ? 0 : mult < 1.7 ? 1 : mult < 2.3 ? 2 : mult < 3 ? 3 : mult < 5 ? 4 : 5)
export const tierColor = (mult: number) => (tierOf(mult) ? LAYERS[tierOf(mult)][3] : '#ffffff')

interface Part { x: number; y: number; vx: number; vy: number; c: string; r: number; life: number; kind: 'spark' | 'chip' | 'coin'; a: number }
interface Rock { x: number; y: number; vy: number; r: number; a: number; va: number }

const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

export function diveCanvas(cv: HTMLCanvasElement, still: boolean) {
  const g = cv.getContext('2d')!
  let W = 0, H = 0, depth = 0, shake = 0, end = 0
  let parts: Part[] = [], rocks: Rock[] = []

  const size = () => {
    const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1)
    W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0)
  }
  size()

  function poly(x: number, y: number, r: number, n: number, a: number, seed: number, fill: string) {
    g.beginPath()
    for (let k = 0; k < n; k++) { const w = a + (k / n) * 6.283, q = r * (0.72 + rnd(seed + k) * 0.4); g[k ? 'lineTo' : 'moveTo'](x + Math.cos(w) * q, y + Math.sin(w) * q) }
    g.closePath(); g.fillStyle = fill; g.fill()
  }
  function gem(x: number, y: number, s: number, c: string, hi: string) {
    g.save(); g.shadowColor = c; g.shadowBlur = s * 1.6
    g.fillStyle = c; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.7, y - s * 0.2); g.lineTo(x + s * 0.35, y + s); g.lineTo(x - s * 0.45, y + s * 0.8); g.lineTo(x - s * 0.7, y - s * 0.25); g.fill()
    g.shadowBlur = 0; g.fillStyle = hi; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.2, y + s * 0.1); g.lineTo(x - s * 0.7, y - s * 0.25); g.fill(); g.restore()
  }

  return {
    size,
    get depth() { return depth },
    start() { depth = 0; parts = []; rocks = [] },
    finish(won: boolean, now: number) {
      end = now
      if (still) return
      if (won) {
        for (let i = 0; i < 130; i++) parts.push({ x: W / 2, y: H * 0.56, vx: (Math.random() - 0.5) * 11, vy: -Math.random() * 14 - 2, c: ['#ffe27a', '#ffc933', '#ffffff'][i % 3], r: 2 + Math.random() * 4, life: 1.6, kind: 'coin', a: 0 })
      } else {
        shake = 26
        for (let i = 0; i < 34; i++) rocks.push({ x: Math.random() * W, y: -Math.random() * H * 0.7, vy: 4 + Math.random() * 6, r: 16 + Math.random() * 38, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.1 })
      }
    },
    draw(now: number, dt: number, state: DiveState, mult: number) {
      if (state === 'run') { depth += dt * (14 + Math.min(mult, 12) * 10); shake = Math.min(14, (mult - 1) * 1.7) } else shake *= 0.92
      if (still) shake = 0
      const L = LAYERS[tierOf(mult)], scroll = depth * 11, cx = W / 2, tip = H * 0.56, half = 74
      g.save(); g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake)
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, L[0]); bg.addColorStop(1, L[1]); g.fillStyle = bg; g.fillRect(-40, -40, W + 80, H + 80)
      const step = 74, off = scroll % step, base = Math.floor(scroll / step)
      for (let row = -1; row < H / step + 2; row++) for (let col = 0; col < 6; col++) {
        const id = (base + row) * 6 + col, x = (col + rnd(id) * 0.8) * (W / 5.4), y = row * step - off + rnd(id + 9) * 40
        poly(x, y, 26 + rnd(id + 3) * 16, 7, rnd(id) * 6, id, rnd(id + 5) > 0.5 ? '#00000038' : '#ffffff0b')
        if (rnd(id + 7) > 0.8) for (let k = 0; k < 3; k++) gem(x + (k - 1) * 13, y + (k % 2) * 9, 8 + rnd(id + k) * 7, L[2], L[3])
      }
      g.beginPath(); g.moveTo(cx - half, -40)
      for (let y = 0; y <= tip + 20; y += 24) g.lineTo(cx - half + rnd(Math.floor((y + scroll) / 24)) * 10, y)
      for (let y = tip + 20; y >= 0; y -= 24) g.lineTo(cx + half - rnd(Math.floor((y + scroll) / 24) + 50) * 10, y)
      g.lineTo(cx + half, -40); g.closePath()
      const sh = g.createLinearGradient(cx - half, 0, cx + half, 0); sh.addColorStop(0, '#020206'); sh.addColorStop(0.5, '#10111f'); sh.addColorStop(1, '#020206'); g.fillStyle = sh; g.fill()
      g.strokeStyle = L[2] + '55'; g.lineWidth = 3; g.stroke()
      for (let y = -(scroll % 150); y < tip - 130; y += 150) {
        g.fillStyle = '#6b4526'; g.fillRect(cx - half, y, half * 2, 10); g.fillRect(cx - half + 2, y, 10, 74); g.fillRect(cx + half - 12, y, 10, 74)
        g.fillStyle = '#ffffff22'; g.fillRect(cx - half, y, half * 2, 2)
        const lamp = g.createRadialGradient(cx - half + 18, y + 20, 0, cx - half + 18, y + 20, 46); lamp.addColorStop(0, '#ffcb6b88'); lamp.addColorStop(1, '#ffcb6b00'); g.fillStyle = lamp; g.fillRect(cx - half - 28, y - 26, 92, 92)
      }
      if (state !== 'crash' || now - end < 250) {
        const lift = state === 'won' ? Math.pow(Math.min(1, (now - end) / 900), 2) * H : 0, y = tip - lift
        g.strokeStyle = '#8a90a8'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx, -40); g.lineTo(cx, y - 110); g.stroke()
        const metal = g.createLinearGradient(cx - 44, 0, cx + 44, 0); metal.addColorStop(0, '#8a5200'); metal.addColorStop(0.3, '#ffd45a'); metal.addColorStop(0.5, '#fff3bd'); metal.addColorStop(1, '#a86500')
        g.fillStyle = metal; g.beginPath(); g.roundRect(cx - 40, y - 112, 80, 62, 14); g.fill()
        g.fillStyle = '#141626'; g.beginPath(); g.roundRect(cx - 22, y - 100, 44, 24, 8); g.fill()
        g.fillStyle = state === 'run' && mult > 2.3 && Math.floor(now / 130) % 2 ? '#ff4d5e' : '#5effa8'; g.shadowColor = g.fillStyle; g.shadowBlur = 14; g.beginPath(); g.arc(cx, y - 88, 6, 0, 7); g.fill(); g.shadowBlur = 0
        g.fillStyle = '#3b4060'; g.fillRect(cx - 46, y - 52, 92, 12)
        g.save(); g.beginPath(); g.moveTo(cx - 40, y - 40); g.lineTo(cx + 40, y - 40); g.lineTo(cx, y + 26); g.closePath()
        const steel = g.createLinearGradient(cx - 40, 0, cx + 40, 0); steel.addColorStop(0, '#3a4058'); steel.addColorStop(0.45, '#e8edff'); steel.addColorStop(1, '#2a2f45'); g.fillStyle = steel; g.fill(); g.clip()
        g.strokeStyle = '#1a1e30aa'; g.lineWidth = 5
        const turn = state === 'run' && !still ? (now / Math.max(2, 9 - mult)) % 16 : 0
        for (let k = -4; k < 8; k++) { g.beginPath(); g.moveTo(cx - 46, y - 40 + k * 16 + turn); g.lineTo(cx + 46, y - 66 + k * 16 + turn); g.stroke() }
        g.restore()
        if (state === 'run') {
          const glow = g.createRadialGradient(cx, y + 24, 0, cx, y + 24, 60 + Math.min(mult, 8) * 12); glow.addColorStop(0, L[3] + 'cc'); glow.addColorStop(1, L[2] + '00'); g.fillStyle = glow; g.fillRect(cx - 160, y - 130, 320, 300)
          if (!still) for (let i = 0; i < 2 + Math.min(mult, 8) * 1.5; i++) {
            const side = Math.random() < 0.5 ? -1 : 1, chip = Math.random() < 0.22, v = 3 + Math.random() * (5 + Math.min(mult, 8)), a = 0.15 + Math.random() * 1.1
            parts.push({ x: cx + side * (4 + Math.random() * 16), y: y + 4 + Math.random() * 18, vx: side * Math.cos(a) * v, vy: -Math.sin(a) * v, c: chip ? L[0] : Math.random() < 0.35 ? '#ffffff' : L[3], r: chip ? 2.5 + Math.random() * 3.5 : 0.8 + Math.random() * 1.4, life: 0.2 + Math.random() * 0.35, kind: chip ? 'chip' : 'spark', a: Math.random() * 6 })
          }
        }
      }
      if (state === 'run' && mult > 1.8) {
        g.strokeStyle = `rgba(255,90,90,${Math.min(0.8, (mult - 1.8) / 2)})`; g.lineWidth = 2
        for (let k = 0; k < Math.min(10, (mult - 1.8) * 5); k++) {
          let x = k % 2 ? cx + half : cx - half, y = 120 + rnd(k) * (tip - 140); g.beginPath(); g.moveTo(x, y)
          for (let s = 0; s < 5; s++) { x += (k % 2 ? 1 : -1) * (8 + rnd(k * 9 + s) * 16); y += (rnd(k * 17 + s) - 0.5) * 30; g.lineTo(x, y) }
          g.stroke()
        }
      }
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.42; p.life -= dt
        g.globalAlpha = Math.max(0, Math.min(1, p.life * 3))
        if (p.kind === 'spark') { g.strokeStyle = p.c; g.lineWidth = p.r; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 1.8, p.y - p.vy * 1.8); g.stroke() }
        else if (p.kind === 'chip') { p.a += 0.3; poly(p.x, p.y, p.r, 4, p.a, Math.floor(p.r * 31), p.c) }
        else { g.fillStyle = p.c; g.beginPath(); g.ellipse(p.x, p.y, p.r * 1.5 * Math.abs(Math.sin(now / 90 + p.r)) + 1, p.r * 1.5, 0, 0, 7); g.fill() }
      }
      g.globalAlpha = 1; parts = parts.filter((p) => p.life > 0)
      for (const r of rocks) {
        if (r.y < H - r.r * 0.5 - rnd(r.r) * 160) { r.y += r.vy; r.vy += 0.6; r.a += r.va }
        poly(r.x, r.y, r.r, 8, r.a, Math.floor(r.r * 7), '#2b2430'); poly(r.x - r.r * 0.15, r.y - r.r * 0.2, r.r * 0.6, 7, r.a, Math.floor(r.r), '#4a3f4f')
      }
      g.restore()
      if (state === 'crash') { g.fillStyle = `rgba(255,30,50,${Math.max(0.12, 0.6 - (now - end) / 700)})`; g.fillRect(0, 0, W, H) }
    },
  }
}
