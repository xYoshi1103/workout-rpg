import { alpha, clamp, glowOf, loadImage, sheet } from './crystal'
import { SparkField, back, dustField, halo, light, orb, put, rays, shine, startLoop, tinted, wave, type Loop } from './stage'

export interface GoalScene {
  /** Platz über dem Text, in den die Scheibe passen muss (CSS-Pixel) */
  space: () => number
  still: boolean
  /** Der Pfeil fliegt los, der Klang trifft 0,48 s später auf */
  onShoot: () => void
  onHit: () => void
}

const TONE = { color: '#a3e635', light: '#e9ffb8' }
/** Einschlag in Sekunden */
const HIT = 0.78
const SHOOT = HIT - 0.48
const REST = 14
const SIZE = 330
/** Richtung vom Einschlag zum Pfeilende, so wie die Bilder gerendert sind */
const DX = -0.835, DY = -0.55

/** Ein Pfeil fliegt in die Zielscheibe. Rückgabe beendet alles. */
export function playGoal(cv: HTMLCanvasElement, o: GoalScene, onError: () => void): () => void {
  let stopped = false
  let loop: Loop | null = null
  let cleanup = () => {}
  const fail = (e: unknown) => {
    console.warn('Zielbild nicht möglich', e)
    if (!stopped) onError()
  }

  const run = async () => {
    const [target, arrow, both] = await Promise.all([0, 1, 2].map((i) => loadImage(`kisten/ziel${i}`)))
    if (stopped) return
    const g = cv.getContext('2d')!
    const density = Math.min(2.5, window.devicePixelRatio || 1)
    const glow = glowOf(tinted(target, TONE.color), 12), shineSheet = sheet(both.width, both.height)
    const beams = rays([TONE.light, TONE.color], 24)
    const wash = orb([[0, alpha(TONE.color, 1)], [0.45, alpha('#3f6212', 0.7)], [1, alpha('#3f6212', 0)]])
    const flash = orb([[0, 'rgba(255,255,255,.42)'], [1, alpha(TONE.color, 0)]])
    const sparks = new SparkField(), dust = dustField()

    let W = 0, H = 0, unit = 1, Y = 0
    const layout = () => {
      const w = cv.clientWidth, h = cv.clientHeight
      if (w !== W || h !== H) {
        W = w
        H = h
        cv.width = Math.round(W * density)
        cv.height = Math.round(H * density)
      }
      const space = Math.max(120, o.space())
      // Die Scheibe füllt etwa zwei Drittel des Bildes
      unit = Math.min(W / 360, space / 262, 1.35)
      Y = space * 0.52
    }
    layout()

    let clock = o.still ? HIT + 9 : 0, shot = false, struck = false
    const draw = (dt: number) => {
      clock += dt
      const t = clock, s = t - HIT, hit = s >= 0
      if (!shot && (t >= SHOOT || o.still)) { shot = true; o.onShoot() }
      if (!struck && hit) {
        struck = true
        if (!o.still) sparks.burst(0, 0, 130, [TONE.color, TONE.light, '#ffffff', '#ffd84d'], 0.95)
        o.onHit()
      }
      g.setTransform(density, 0, 0, density, 0, 0)
      g.fillStyle = '#06070e'
      g.fillRect(0, 0, W, H)
      const reach = Math.max(W, 800 * unit)
      put(g, wash, W / 2, Y, reach, reach, hit ? 0.45 : 0.2)
      const shake = hit && s < 0.35 && !o.still ? (1 - s / 0.35) * 10 : 0
      g.translate(W / 2 + (Math.random() - 0.5) * shake, Y + (Math.random() - 0.5) * shake)
      g.scale(unit, unit)

      if (hit) {
        g.save()
        g.rotate(t * 0.06)
        light(g, beams, 0, 0, 700, 700, clamp(s / 0.4) * 0.75)
        g.restore()
      }
      // Die Scheibe springt herein und federt beim Einschlag nach
      const bounce = hit ? 1 + Math.exp(-s * 7) * Math.sin(s * 34) * 0.07 : 1
      const size = SIZE * (0.3 + 0.7 * back(clamp(t / 0.5))) * bounce
      const y = s > 0.8 && !o.still ? Math.sin((s - 0.8) * 1.5) * 3 : 0
      halo(g, glow, target.width, 0, y, size, clamp(t / 0.3) * (hit ? 0.7 + clamp(1 - s) * 0.3 : 0.3))
      put(g, hit ? both : target, 0, y, size, size, clamp(t / 0.2))
      if (!hit && t > 0.42) {
        const far = (HIT - t) / (HIT - 0.42), near = 1 + far * 1.5
        for (let i = 5; i >= 0; i--) {
          const d = far * 430 + i * 13
          put(g, arrow, DX * d, DY * d, SIZE * near, SIZE * near, i ? 0.09 : 1)
        }
      }
      if (hit && !o.still) {
        for (const delay of [0, 0.12, 0.24]) wave(g, 0, 0, (s - delay) / 0.75, 290, TONE.light)
        light(g, flash, 0, 0, 420, 420, clamp(1 - s / 0.35))
        const sweep = s < 0.8 ? -1 : ((s - 0.8) % 4.5) / 0.95
        if (sweep > 0 && sweep < 1) light(g, shine(both, shineSheet, sweep), 0, y, size, size, 0.55)
      }
      sparks.draw(g, dt)
      g.setTransform(density, 0, 0, density, 0, 0)
      if (!o.still) dust(g, W, H, t, dt, TONE.light)
      return !o.still && t < REST
    }
    const refit = () => { layout(); loop?.wake() }
    window.addEventListener('resize', refit)
    cleanup = () => window.removeEventListener('resize', refit)
    loop = startLoop(draw, fail)
  }
  run().catch(fail)
  return () => { stopped = true; loop?.stop(); cleanup() }
}
