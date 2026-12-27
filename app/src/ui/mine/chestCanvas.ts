import type { ChestTier } from '../../config/engagement'
import { alpha, clamp, glowOf, loadImage, sheet } from '../crystal'
import { SparkField, back, dustField, halo, light, orb, out3, put, rays, shine, startLoop, tinted, wave, TAU, type Loop } from '../stage'

/** Öffnungswinkel des Deckels je Bild (Bogenmaß), Dateien kisten/<Stufe>-<Nummer> */
const LIDS = [0, 0.09, 0.3, 0.62, 0.95, 1.2, 1.3]
/** Während die Kiste noch geladen wird, geht der Deckel höchstens bis zu diesem Bild auf */
const PEEK = 2
/**
 * Je Seltenheit mehr: Die Kiste wird bis zu viermal von innen getroffen und wechselt dabei die Farbe.
 * Bei jedem Schlag kann es weitergehen, erst wenn sie aufspringt, steht die Seltenheit fest. Zeiten in Sekunden.
 */
const HITS = [0.65, 1.25, 1.98, 2.85]
const SHOW = [
  { wait: 0.52, sparks: 45, shake: 4, coins: 16 },
  { wait: 0.85, sparks: 100, shake: 8, coins: 28 },
  { wait: 1.2, sparks: 170, shake: 13, coins: 44 },
  { wait: 1.75, sparks: 230, shake: 20, coins: 60 },
] as const
/** Mythisch: kurz vor dem Aufspringen wird alles dunkel und still */
const DARK = 0.75
/** So lange steht die Kiste offen, bevor der Schatz aufsteigt */
const RISE = 0.6
const LEAVE = 1.6
/** Danach steht das Bild still, das spart Akku */
const REST = 24
const RAINBOW = ['#ff4d8d', '#ffd84d', '#a96bff', '#22d3ee', '#ffffff', '#ff8a3d']
/** Größe der Kiste, alles in Einheiten eines 360 breiten Handys */
const SIZE = 330

export interface ChestScene {
  tier: ChestTier
  item: string
  /** 0 gewöhnlich bis 3 mythisch, dazu die Farben aller Stufen */
  rank: number
  tones: readonly { color: string; light: string }[]
  /** Platz über dem Text, in den der Schatz passen muss (CSS-Pixel) */
  space: () => number
  /** Reduzierte Bewegung: nur das fertige Bild */
  still: boolean
  onHit: (level: number) => void
  /** Spannung bis zum Aufspringen, Dauer in Sekunden */
  onRise: (seconds: number) => void
  onOpen: () => void
  onText: () => void
  onDone: () => void
}

const chestFile = (tier: ChestTier, i: number, mask = false) => `kisten/${tier}-${i}${mask ? '-l' : ''}`
const chestImages = (tier: ChestTier) => Promise.all([
  Promise.all(LIDS.map((_, i) => loadImage(chestFile(tier, i)))),
  Promise.all(LIDS.slice(1).map((_, i) => loadImage(chestFile(tier, i + 1, true)))),
  Promise.all(Array.from({ length: 8 }, (_, i) => loadImage(`kisten/m${i}`))),
])
/** Bilder schon beim Lesen der Kistenseite holen, dann beginnt das Öffnen sofort */
export const preloadChest = (tier: ChestTier): void => void chestImages(tier).catch(() => {})

/** Die gerenderte Münze ist hell wie Silber, hier wird sie Gold */
function golden(img: HTMLImageElement) {
  const out = sheet(img.width, img.height)
  const g = out.getContext('2d')!
  g.drawImage(img, 0, 0)
  for (const [mode, c] of [['color', '#ffb300'], ['overlay', '#ffcf4a'], ['destination-in', '']] as const) {
    g.globalCompositeOperation = mode
    if (mode === 'destination-in') g.drawImage(img, 0, 0)
    else { g.fillStyle = c; g.fillRect(0, 0, out.width, out.height) }
  }
  return out
}

/** Lichtsäule aus der offenen Kiste */
function beamOf(tone: { color: string; light: string }, rank: number) {
  const out = sheet(600, 520)
  const g = out.getContext('2d')!
  g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * 0.15 + (i % 2) * 0.04, w = (14 + (i % 3) * 10) * (1 + rank * 0.15)
    const x = 300 + Math.sin(a) * 500, y = 520 - Math.cos(a) * 500
    const q = g.createLinearGradient(300, 500, x, y)
    q.addColorStop(0, alpha(tone.light, 0.5))
    q.addColorStop(0.35, alpha(tone.color, 0.3))
    q.addColorStop(1, alpha(tone.color, 0))
    g.fillStyle = q
    g.beginPath()
    g.moveTo(256 + i * 9, 500)
    g.lineTo(x - w * 2, y)
    g.lineTo(x + w * 2, y)
    g.lineTo(272 + i * 9, 500)
    g.fill()
  }
  return glowOf(out, 3)
}

/** Spielt das Öffnen einer Kiste auf der Zeichenfläche ab. */
export function playChest(cv: HTMLCanvasElement, o: ChestScene, onError: () => void): { skip: () => void; wake: () => void; stop: () => void } {
  let stopped = false
  let loop: Loop | null = null
  let skip = () => {}
  let wake = () => {}
  let cleanup = () => {}
  const fail = (e: unknown) => {
    console.warn('Kistenbild nicht möglich', e)
    if (!stopped) onError()
  }

  const run = async () => {
    const [[frames, masks, coinImages], item] = await Promise.all([chestImages(o.tier), loadImage(`schaetze/${o.item}`)])
    if (stopped) return
    const g = cv.getContext('2d')!
    const density = Math.min(2.5, window.devicePixelRatio || 1)
    const R = o.rank, cfg = SHOW[R], tone = o.tones[R]
    const lastHit = HITS[R], OPEN = lastHit + cfg.wait
    const TEXT = OPEN + 1.95 + R * 0.12, DONE = OPEN + 2.3 + R * 0.45

    // Alles Weiche einmal vorbereiten. Vor dem Aufspringen reichen die ersten Lichtmasken.
    const lit = o.tones.slice(0, R + 1).map((c, k) => masks.slice(0, k === R ? masks.length : PEEK).map((m) => {
      const color = tinted(m, c.color)
      return { color, glow: glowOf(color, 9) }
    }))
    const white = masks.map((m) => tinted(m, '#ffffff'))
    const coins = coinImages.map(golden)
    const itemGlow = glowOf(tinted(item, tone.color), 12), itemWhite = tinted(item, '#ffffff'), itemShine = sheet(item.width, item.height)
    const beam = beamOf(tone, R)
    const raysA = rays(R === 3 ? RAINBOW : [tone.light, tone.color], 26), raysB = rays([tone.color], 14)
    const wash = (c: string) => orb([[0, alpha(c, 0.75)], [0.5, alpha(c, 0.22)], [1, alpha(c, 0)]])
    const washes = [wash('#8e9ac4'), ...o.tones.slice(0, R + 1).map((c) => wash(c.color))]
    const flash = orb([[0, 'rgba(255,255,255,1)'], [0.35, alpha(tone.light, 0.55)], [1, alpha(tone.color, 0)]])
    const shadow = orb([[0, 'rgba(0,0,0,.75)'], [1, 'rgba(0,0,0,0)']])
    const sparks = new SparkField(), dust = dustField()
    const money: { x: number; y: number; vx: number; vy: number; r: number; w: number; s: number; turn: number; tilt: number; front: boolean }[] = []

    let W = 0, H = 0, unit = 1, goalY = 0, goalSize = 0, itemY = 0, itemSize = 0
    const layout = () => {
      const w = cv.clientWidth, h = cv.clientHeight
      if (w !== W || h !== H) {
        W = w
        H = h
        cv.width = Math.round(W * density)
        cv.height = Math.round(H * density)
      }
      unit = Math.min(W / 360, H / 700, 1.35)
      const space = Math.max(120, o.space())
      goalSize = Math.min(250, (space * 0.84) / unit)
      goalY = (space * 0.53 - H * 0.585) / unit
    }
    layout()
    itemY = goalY
    itemSize = goalSize

    const colors = R === 3 ? RAINBOW : [tone.color, tone.light, '#ffffff', '#ffd84d']
    const events: [number, () => void][] = []
    if (!o.still) {
      for (let k = 0; k <= R; k++) events.push([HITS[k], () => { o.onHit(k); sparks.burst(0, -20, 14 + k * 16, [o.tones[k].color, o.tones[k].light], 0.5 + k * 0.12) }])
      if (R) events.push([lastHit + 0.18, () => o.onRise(cfg.wait - 0.18 - (R === 3 ? DARK : 0))])
    }
    events.push([OPEN, () => {
      o.onOpen()
      if (o.still) return
      sparks.burst(0, -50, cfg.sparks, colors, 0.7 + R * 0.2, 260)
      for (let i = 0; i < cfg.coins; i++) money.push({
        x: (Math.random() - 0.5) * 130, y: -34, vx: (Math.random() - 0.5) * (200 + R * 60), vy: -(330 + Math.random() * (330 + R * 55)),
        r: Math.random() * 8, w: (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 16), s: 18 + Math.random() * 16, turn: 2 + Math.random() * 2, tilt: Math.random() * TAU, front: Math.random() < 0.5,
      })
    }])
    if (!o.still && R > 1) events.push([OPEN + (R === 3 ? 1.8 : RISE + 0.35), () => sparks.burst(0, itemY, cfg.sparks, colors, 1.15)])
    if (!o.still && R === 3) for (const at of [0.9, 2.3, 2.8, 3.3]) events.push([OPEN + at, () => sparks.burst((Math.random() - 0.5) * 200, itemY + (Math.random() - 0.5) * 120, 60, RAINBOW, 0.7)])
    events.push([TEXT, o.onText], [DONE, o.onDone])
    events.sort((a, b) => a[0] - b[0])

    let clock = o.still ? OPEN + 9 : 0
    skip = () => {
      if (clock < OPEN) {
        // Schläge überspringen, der große Moment bleibt
        while (events[0] && events[0][0] < OPEN) events.shift()
        clock = OPEN
      } else if (clock < DONE) clock = DONE
      loop?.wake()
    }

    const lidAt = (t: number) => {
      if (t >= OPEN) {
        const s = clamp((t - OPEN) / 0.55)
        return 1.27 * back(s)
      }
      if (R === 3 && t > OPEN - DARK) return 0
      let v = 0
      for (let k = 0; k <= R; k++) {
        const d = t - HITS[k]
        if (d >= 0 && d < 0.34) v = Math.max(v, Math.sin((d / 0.34) * Math.PI) * (0.1 + k * 0.07))
      }
      const wait = t - lastHit - 0.34
      if (wait > 0) v = Math.max(v, 0.045 + 0.05 * Math.abs(Math.sin(t * 31)) * clamp(wait / (cfg.wait - 0.34)))
      return v
    }

    const drawMoney = (front: boolean) => {
      for (const c of money) {
        if (c.front !== front || c.y > 460) continue
        const i = ((Math.floor(c.r) % 8) + 8) % 8
        g.save()
        g.translate(c.x, c.y)
        g.rotate(c.tilt)
        g.drawImage(coins[i], -c.s / 2, -c.s / 2, c.s, c.s)
        g.restore()
      }
    }

    const drawChest = (t: number, since: number, level: number, hit: number) => {
      const open = since >= 0
      const away = open ? clamp((since - LEAVE) / 0.7) : 0, seen = 1 - away
      if (seen <= 0) return
      const arrive = clamp(t / 0.42), slide = out3(away) * 150
      const jumping = !open && hit < 0.36
      const y = (1 - out3(arrive)) * -300 - (jumping ? Math.sin((hit / 0.36) * Math.PI) * (12 + level * 7) : 0) + slide
      const squash = t < 0.6 ? 1 + 0.06 * Math.sin(clamp((t - 0.3) / 0.3) * Math.PI) : 1
      put(g, shadow, 0, 92 + slide, 310, 50, seen * arrive)
      const angle = lidAt(t)
      let f = 0
      LIDS.forEach((a, i) => { if (Math.abs(a - angle) < Math.abs(LIDS[f] - angle)) f = i })
      if (level < R) f = Math.min(f, PEEK)
      g.save()
      g.translate(0, y)
      if (jumping) g.rotate(Math.sin((hit / 0.36) * TAU) * (0.05 + level * 0.02))
      g.scale(1 / squash, squash)
      const glow = f && level >= 0 ? lit[level][f - 1] : null
      if (glow) halo(g, glow.glow, masks[0].width, 0, 0, SIZE, seen)
      put(g, frames[f], 0, 0, SIZE, SIZE, seen)
      if (glow) {
        const power = open ? clamp(since / 0.3) * (1 - clamp((since - 1.2) / 1) * 0.4) * 0.62 : 0.95
        light(g, glow.color, 0, 0, SIZE, SIZE, power * seen)
        light(g, white[f - 1], 0, 0, SIZE, SIZE, (open ? clamp(1 - since / 0.6) * 0.28 : 0.3) * seen)
      }
      g.restore()
      if (open && since < 2.3) {
        const k = clamp(since / 0.3) * clamp(2.3 - since) * 0.75
        const w = beam.canvas.width / beam.scale, h = beam.canvas.height / beam.scale
        light(g, beam.canvas, 0, y - 260, w, h, k * (0.8 + 0.2 * Math.sin(t * 23)))
      }
    }

    const drawItem = (t: number, since: number) => {
      if (since < RISE) return
      const k = clamp((since - RISE) / (0.6 + R * 0.08)), seen = clamp((since - RISE) / 0.12)
      const settled = k >= 1 && !o.still
      const y = -30 + (itemY + 30) * out3(k) + (settled ? Math.sin(t * 1.5) * 4 : 0)
      const size = (0.12 + 0.88 * back(k)) * itemSize
      halo(g, itemGlow, item.width, 0, y, size, seen * (0.75 + clamp(1 - since) * 0.25))
      g.save()
      g.translate(0, y)
      g.rotate((1 - out3(k)) * (R > 1 ? -5 : -1.2) + (settled ? Math.sin(t * 0.9) * 0.03 : 0))
      put(g, item, 0, 0, size, size, seen)
      put(g, itemWhite, 0, 0, size, size, clamp(1 - (since - RISE - 0.25) / 0.5) * seen)
      const sweep = o.still || since < 2 ? -1 : ((since - 2) % 4.5) / 0.95
      if (sweep > 0 && sweep < 1) light(g, shine(item, itemShine, sweep), 0, 0, size, size, 0.55)
      g.restore()
    }

    const draw = (dt: number) => {
      clock += dt
      const t = clock, since = t - OPEN, open = since >= 0
      while (events[0] && events[0][0] <= t) events.shift()![1]()
      let level = -1
      for (let k = 0; k <= R; k++) if (t >= HITS[k]) level = k
      if (open) level = R
      const dark = R === 3 && !open && t > OPEN - DARK
      const hit = level >= 0 ? t - HITS[level] : 9
      // Ändert sich der Platz (Schatz behalten), gleitet der Schatz an die neue Stelle
      const ease = 1 - 0.001 ** (dt * 1.6)
      itemY += (goalY - itemY) * (o.still ? 1 : ease)
      itemSize += (goalSize - itemSize) * (o.still ? 1 : ease)

      const X = W / 2, Y = H * 0.585
      g.setTransform(density, 0, 0, density, 0, 0)
      g.fillStyle = '#06070e'
      g.fillRect(0, 0, W, H)
      const reach = Math.max(W * 1.1, 860 * unit)
      put(g, washes[level + 1], X, open ? Y + itemY * unit * clamp(since / RISE) : Y, reach, reach, dark ? 0.08 : open ? 0.62 : 0.28 + 0.1 * Math.max(0, level))

      const shake = o.still ? 0 : open ? (since < 0.45 ? (1 - since / 0.45) * cfg.shake : 0) : hit < 0.25 ? (1 - hit / 0.25) * (3 + level * 2.5) : dark ? 0 : t > lastHit + 0.34 ? 1.2 + R * 1.1 : 0
      g.translate(X + (Math.random() - 0.5) * shake, Y + (Math.random() - 0.5) * shake)
      g.scale(unit, unit)

      if (open && R > 0) {
        const k = clamp((since - RISE) / 0.5)
        for (const [img, speed, size] of [[raysA, 0.09, 1], [raysB, -0.06, 0.82]] as const) {
          g.save()
          g.translate(0, itemY)
          g.rotate(t * speed)
          const w = 700 * size * (0.75 + 0.25 * k)
          light(g, img, 0, 0, w, w, k * (0.55 + R * 0.13))
          g.restore()
        }
      }
      drawChest(t, since, level, hit)
      for (const c of money) {
        c.vy += 900 * dt
        c.x += c.vx * dt
        c.y += c.vy * dt
        c.r += c.w * dt
        c.tilt += c.turn * dt
      }
      drawMoney(false)
      if (open) {
        drawItem(t, since)
        if (!o.still) {
          for (let i = 0; i <= R; i++) wave(g, 0, -50, (since - i * 0.13) / 0.8, 280 + R * 50, tone.light)
          light(g, flash, 0, -50, 600, 600, clamp(1 - since / (0.3 + R * 0.06)) * 0.24)
        }
      } else if (!dark && t > lastHit + 0.18) for (let i = 0; i < 1 + R; i++) sparks.suck(0, -30, tone.light)
      drawMoney(true)
      sparks.draw(g, dt)

      g.setTransform(density, 0, 0, density, 0, 0)
      if (!o.still) dust(g, W, H, t, dt, level < 0 ? '#ffffff' : o.tones[level].light, dark ? 0.05 : 0.2)
      if (open) {
        const shade = g.createLinearGradient(0, H * 0.55, 0, H)
        shade.addColorStop(0, 'rgba(6,7,14,0)')
        shade.addColorStop(1, `rgba(6,7,14,${0.9 * clamp(since - LEAVE + 0.3)})`)
        g.fillStyle = shade
        g.fillRect(0, 0, W, H)
      }
      return !o.still && t < OPEN + REST
    }

    const refit = () => { layout(); loop?.wake() }
    window.addEventListener('resize', refit)
    cleanup = () => window.removeEventListener('resize', refit)
    wake = refit
    loop = startLoop(draw, fail)
  }

  run().catch(fail)
  return {
    skip: () => skip(),
    wake: () => wake(),
    stop: () => { stopped = true; loop?.stop(); cleanup() },
  }
}
