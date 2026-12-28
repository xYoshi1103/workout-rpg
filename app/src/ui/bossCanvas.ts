import { alpha, clamp, glowOf, loadImage, sheet } from './crystal'
import { SparkField, TAU, back, halo, light, orb, put, rays, shine, startLoop, tinted, wave, type Loop } from './stage'

/** Stimmung im Hintergrund, passend zur Saison */
const SEASON_WEATHER: Record<string, string> = { frost: 'snow', ember: 'ember', storm: 'bolt', deep: 'bubble', dune: 'sand', star: 'star' }
const SEASON_LIGHT: Record<string, string> = { frost: '#e2f7ff', ember: '#ffe0b8', storm: '#e0e9ff', deep: '#c9fff3', dune: '#fff0c2', star: '#efe0ff' }

/** Ab hier zeigt das Bild glühende Risse */
export const CRACKED = 50
export const bossImage = (id: string, hpPercent: number) => `${import.meta.env.BASE_URL}bosse/${id}-${hpPercent <= CRACKED ? 1 : 0}.webp`
export const trophyImage = (id: string) => `${import.meta.env.BASE_URL}bosse/sieg-${id}.webp`

export interface BossScene {
  id: string
  color: string
  /** Für Monats-Bosse, sonst richtet sich beides nach der Saison */
  weather?: string
  light?: string
  /** Siegerbild (Pfad ohne Endung) */
  trophy?: string
  still: boolean
  /** Leben in Prozent beim Öffnen. 0 zeigt gleich das Siegerabzeichen. */
  hp: number
  /** Bereit für den ersten Hieb */
  onReady: () => void
  /** Der Boss lädt sich auf, bevor er zerspringt */
  onBreak: () => void
  onWin: () => void
}
export interface BossShow {
  hit: (label: string, strong: boolean, hpAfter: number) => void
  stop: () => void
}

/** Schnee, Funken, Regen mit Blitzen, Luftblasen, Sand oder Sterne */
function weather(kind: string) {
  const n = kind === 'bolt' ? 26 : kind === 'star' ? 56 : 36
  const list = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), v: 0.4 + Math.random(), s: 0.6 + Math.random() * 1.7, p: Math.random() * 7 }))
  let flash = 0, next = 1.6
  let path: [number, number][] = []
  return (g: CanvasRenderingContext2D, W: number, H: number, t: number, dt: number, c: string, l: string) => {
    g.save()
    g.globalCompositeOperation = 'lighter'
    for (const p of list) {
      let a = 0.5, r = p.s, dx = 0, dy = 0
      if (kind === 'snow') { dy = 22 + 26 * p.v; dx = Math.sin(t * 0.8 + p.p) * 12; a = 0.65 }
      else if (kind === 'ember') { dy = -34 - 50 * p.v; dx = Math.sin(t * 2 + p.p) * 18; a = 0.35 + 0.5 * Math.abs(Math.sin(t * 4 + p.p)) }
      else if (kind === 'bubble') { dy = -16 - 26 * p.v; dx = Math.sin(t * 1.4 + p.p) * 9; r *= 1.7 }
      else if (kind === 'sand') { dx = 70 + 110 * p.v; dy = Math.sin(t + p.p) * 8; a = 0.4 }
      else if (kind === 'bolt') { dy = 260 + 240 * p.v; dx = -60; a = 0.22 }
      else a = 0.25 + 0.6 * Math.abs(Math.sin(t * 1.1 + p.p))
      p.x = (p.x + (dx * dt) / W + 1) % 1
      p.y = (p.y + (dy * dt) / H + 1) % 1
      const x = p.x * W, y = p.y * H
      g.globalAlpha = a
      g.fillStyle = g.strokeStyle = p.s > 1.5 ? l : c
      g.lineWidth = 1
      if (kind === 'sand') { g.fillRect(x, y, 7 * p.s, 1); continue }
      g.beginPath()
      if (kind === 'bolt') { g.moveTo(x, y); g.lineTo(x + 3, y - 15) } else g.arc(x, y, r, 0, TAU)
      if (kind === 'bolt' || kind === 'bubble') g.stroke()
      else g.fill()
    }
    if (kind === 'bolt') {
      if (t > next) {
        next = t + 3 + Math.random() * 4
        flash = 0.32
        let x = Math.random() < 0.5 ? W * (0.08 + Math.random() * 0.16) : W * (0.76 + Math.random() * 0.16), y = 0
        path = [[x, y]]
        while (y < H * 0.62) { y += 14 + Math.random() * 22; x += (Math.random() - 0.5) * 36; path.push([x, y]) }
      }
      if (flash > 0) {
        flash -= dt
        const a = clamp(flash / 0.32)
        g.lineJoin = 'round'
        for (const [w, q, k] of [[9, 0.25, c], [2, 1, '#ffffff']] as const) {
          g.globalAlpha = a * q
          g.strokeStyle = k
          g.lineWidth = w
          g.beginPath()
          for (const p of path) g.lineTo(p[0], p[1])
          g.stroke()
        }
      }
    }
    g.restore()
  }
}

/** Zerlegt ein Bild in dreieckige Splitter. Maße als Anteil der Bildbreite, Mitte = 0. */
function shards(im: HTMLImageElement, n = 9) {
  const S = im.width
  const near = (i: number) => (i > 0 && i < n ? (Math.random() - 0.5) * 0.7 : 0)
  const grid = Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => [((i + near(i)) * S) / n, ((j + near(j)) * S) / n]))
  // Leere Ecken des Bildes brauchen keine Splitter
  const small = sheet(n, n), sg = small.getContext('2d', { willReadFrequently: true })!
  sg.drawImage(im, 0, 0, n, n)
  const filled = sg.getImageData(0, 0, n, n).data
  const out: { c: HTMLCanvasElement; x: number; y: number; w: number; h: number; vx: number; vy: number; spin: number }[] = []
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (filled[(j * n + i) * 4 + 3] < 12) continue
    const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i + 1], d = grid[j + 1][i]
    for (const tri of Math.random() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
      const xs = tri.map((p) => p[0]), ys = tri.map((p) => p[1])
      const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y
      const piece = sheet(w, h), g = piece.getContext('2d')!
      g.beginPath()
      for (const p of tri) g.lineTo(p[0] - x, p[1] - y)
      g.clip()
      g.drawImage(im, -x, -y)
      const cx = (x + w / 2) / S - 0.5, cy = (y + h / 2) / S - 0.5
      const at = Math.atan2(cy, cx) + (Math.random() - 0.5) * 0.5, v = 0.5 + Math.random() * 1.3
      out.push({ c: piece, x: cx, y: cy, w: w / S, h: h / S, vx: Math.cos(at) * v, vy: Math.sin(at) * v - 0.35, spin: (Math.random() - 0.5) * 11 })
    }
  }
  return out
}

/** Bildgröße des Bosses in Zeichen-Einheiten */
const SIZE = 318
/** So lange nach der letzten Bewegung bleibt das Bild lebendig, danach ruht es und spart Akku */
const REST = 25

/** Der Saison-Boss: schwebt, steckt Hiebe ein und zerspringt, wenn er besiegt ist. */
export function playBoss(cv: HTMLCanvasElement, o: BossScene, onError: () => void): BossShow {
  let stopped = false
  let loop: Loop | null = null
  let cleanup = () => {}
  let strike: BossShow['hit'] = () => {}
  const fail = (e: unknown) => {
    console.warn('Boss-Bild nicht möglich', e)
    if (!stopped) onError()
  }

  const run = async () => {
    const [whole, cracked, trophy] = await Promise.all([`bosse/${o.id}-0`, `bosse/${o.id}-1`, o.trophy ?? `bosse/sieg-${o.id}`].map((f) => loadImage(f)))
    if (stopped) return
    const g = cv.getContext('2d')!
    const density = Math.min(2.5, window.devicePixelRatio || 1)
    const c = o.color, l = o.light ?? SEASON_LIGHT[o.id] ?? '#ffffff'
    const look = (im: HTMLImageElement) => ({ im, glow: glowOf(tinted(im, c), 12), white: tinted(im, '#ffffff'), sheen: sheet(im.width, im.height) })
    const looks = [look(whole), look(cracked)], prize = look(trophy)
    const beams = rays([l, c], 22)
    const wash = orb([[0, alpha(c, 1)], [0.4, alpha(c, 0.32)], [1, alpha(c, 0)]])
    const flash = orb([[0, 'rgba(255,255,255,.75)'], [0.3, alpha(l, 0.4)], [1, alpha(c, 0)]])
    const shadow = orb([[0, 'rgba(0,0,0,.9)'], [1, 'rgba(0,0,0,0)']])
    const sky = weather(o.weather ?? SEASON_WEATHER[o.id]), sparks = new SparkField()
    let bits: ReturnType<typeof shards> = []

    let W = 0, H = 0, unit = 1
    const layout = () => {
      W = cv.clientWidth
      H = cv.clientHeight
      cv.width = Math.round(W * density)
      cv.height = Math.round(H * density)
      unit = Math.min(W / 372, H / 440)
    }
    layout()

    let t = 0, active = 0, ready = false, hp = o.hp
    let hitAt = -9, power = 0, side = 0, slash = 0
    /** Beginn des Zerspringens, -1 = lebt noch. Schon besiegt: Animation liegt weit zurück */
    let die = o.hp <= 0 ? -99 : -1
    let burst = o.hp <= 0
    const labels: { t: number; x: number; text: string }[] = []
    const LOAD = 1.3

    strike = (label, strong, hpAfter) => {
      active = t
      hp = hpAfter
      if (o.still) {
        if (hp <= 0) { die = -99; burst = true; o.onWin() }
        loop?.wake()
        return
      }
      hitAt = t
      power = strong ? 1 : 0.7
      side = (Math.random() - 0.5) * 110
      slash = -0.7 + Math.random() * 0.5
      sparks.burst(side, 0, strong ? 110 : 70, [c, l, '#ffffff'], power)
      labels.push({ t: 0, x: side * 0.6, text: label })
      if (hp <= 0) {
        bits = shards(cracked)
        die = t + 0.6
        o.onBreak()
      }
      loop?.wake()
    }

    const draw = (dt: number) => {
      t += dt
      const dying = die !== -1
      const gone = dying && t - die >= LOAD, u = gone ? t - die - LOAD : 0
      const load = dying ? clamp((t - die) / LOAD) : 0
      const s = t - hitAt
      const enter = o.still ? 1 : clamp(t / 0.7)
      if (!ready && (t > 1.05 || o.still)) { ready = true; o.onReady() }
      if (gone && !burst) {
        burst = true
        active = t
        sparks.burst(0, 0, 220, [c, l, '#ffffff', '#ffd84d'], 1.4)
        o.onWin()
      }
      const b = looks[hp <= CRACKED ? 1 : 0]

      g.setTransform(density, 0, 0, density, 0, 0)
      g.clearRect(0, 0, W, H)
      const X = W / 2, Y = H * 0.54
      put(g, wash, X, Y, 800 * unit, 800 * unit, 0.4 + (o.still ? 0 : 0.05 * Math.sin(t * 1.7)))
      if (!o.still) sky(g, W, H, t, dt, c, l)
      const shake = s < 0.4 ? (1 - s / 0.4) * 11 * power : load > 0 && !gone ? load * 7 : gone && u < 0.5 ? (1 - u / 0.5) * 18 : 0
      g.translate(X + (Math.random() - 0.5) * shake, Y + (Math.random() - 0.5) * shake)
      g.scale(unit, unit)
      g.save()
      g.rotate(t * 0.05)
      light(g, beams, 0, 0, 660, 660, gone ? 0.7 : 0.32)
      g.restore()

      if (!gone) {
        const recoil = s < 0.6 ? Math.exp(-s * 7) * Math.cos(s * 22) * 0.07 * power : 0
        const push = s < 0.6 ? Math.exp(-s * 6) * -side : 0
        const z = SIZE * (0.55 + 0.45 * back(enter)) * (1 + (o.still ? 0 : 0.012 * Math.sin(t * 1.9))) * (1 - recoil) * (1 + load * 0.08)
        put(g, shadow, 0, SIZE * 0.55, SIZE * 0.8, 44, 0.7 * enter)
        g.save()
        g.translate(push * 0.14, o.still ? 0 : Math.sin(t * 1.25) * 6)
        g.rotate((o.still ? 0 : Math.sin(t * 0.8) * 0.018) + push * 0.0014)
        halo(g, b.glow, b.im.width, 0, 0, z, (hp <= CRACKED ? 0.75 + 0.25 * Math.sin(t * 5) : 0.55) * enter + load)
        put(g, b.im, 0, 0, z, z, enter)
        if (s < 0.16) light(g, b.white, 0, 0, z, z, (1 - s / 0.16) * 0.7)
        if (load > 0) light(g, b.white, 0, 0, z, z, load * load * 0.9)
        else if (!o.still && s > 1) {
          const m = (t % 5.2) / 1.1
          if (m < 1) light(g, shine(b.im, b.sheen, m), 0, 0, z, z, 0.4)
        }
        g.restore()
        if (s < 0.26) {
          // Hieb als Lichtsichel
          const m = s / 0.26, L = 210 * Math.min(1, m * 3.5), off = m * 60
          g.save()
          g.translate(side * 0.5, 0)
          g.rotate(slash)
          g.globalCompositeOperation = 'lighter'
          for (const [w, q, k] of [[26, 0.35, c], [7, 1, '#ffffff']] as const) {
            g.globalAlpha = (1 - m) * q
            g.fillStyle = k
            g.beginPath()
            g.moveTo(off - L, 0)
            g.quadraticCurveTo(off, -w * (1 - m), off + L, 0)
            g.quadraticCurveTo(off, w * (1 - m), off - L, 0)
            g.fill()
          }
          g.restore()
        }
        wave(g, side * 0.6, 0, s / 0.6, 170, l)
      } else {
        if (u < 3) for (const p of bits) {
          const f = 1 - Math.exp(-u * 1.7)
          g.save()
          g.translate((p.x + p.vx * f) * SIZE, (p.y + p.vy * f + u * u * 0.55) * SIZE)
          g.rotate(p.spin * f)
          g.scale(Math.cos(p.spin * u * 0.6), 1)
          put(g, p.c, 0, 0, p.w * SIZE, p.h * SIZE, clamp(2.6 - u))
          g.restore()
        }
        for (const d of [0, 0.14, 0.3]) wave(g, 0, 0, (u - d) / 0.9, 330, l)
        light(g, flash, 0, 0, 700 * (1 + u), 700 * (1 + u), clamp(1 - u / 0.5))
        const e = o.still ? 1 : clamp((u > 90 ? t : u - 0.7) / 0.55)
        if (e > 0) {
          const z = 268 * (0.4 + 0.6 * back(e)), y = o.still ? 0 : Math.sin(t * 1.4) * 5
          halo(g, prize.glow, trophy.width, 0, y, z, e)
          put(g, trophy, 0, y, z, z, e)
          const m = (t % 4) / 1
          if (!o.still && m < 1) light(g, shine(trophy, prize.sheen, m), 0, y, z, z, 0.6)
        }
      }
      sparks.draw(g, dt)
      g.textAlign = 'center'
      g.lineJoin = 'round'
      for (const n of labels) {
        n.t += dt
        if (n.t > 1.3) continue
        g.globalAlpha = clamp((1.3 - n.t) / 0.4)
        g.font = `700 ${Math.round(48 * back(clamp(n.t / 0.18)) + 2)}px 'Space Grotesk Variable', sans-serif`
        g.lineWidth = 7
        g.strokeStyle = 'rgba(6,7,14,.88)'
        g.fillStyle = '#fff'
        g.strokeText(n.text, n.x, -70 - n.t * 52)
        g.fillText(n.text, n.x, -70 - n.t * 52)
      }
      g.globalAlpha = 1
      return !o.still && (t - active < REST || (dying && !burst))
    }

    loop = startLoop(draw, fail)
    const refit = new ResizeObserver(() => { if (cv.clientWidth !== W || cv.clientHeight !== H) { layout(); loop?.wake() } })
    refit.observe(cv)
    // Antippen weckt das ruhende Bild wieder auf
    const wake = () => { active = t; loop?.wake() }
    cv.addEventListener('pointerdown', wake)
    cleanup = () => { refit.disconnect(); cv.removeEventListener('pointerdown', wake) }
  }
  run().catch(fail)
  return {
    hit: (label, strong, hpAfter) => strike(label, strong, hpAfter),
    stop: () => { stopped = true; loop?.stop(); cleanup() },
  }
}
