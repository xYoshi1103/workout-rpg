import type { Rarity } from '../config/achievements'
import { alpha, clamp, glowOf, loadImage, sheet } from './crystal'
import { SparkField, TAU, back, dustField, halo, light, orb, out3, put, rays, shine, startLoop, tinted, wave, type Loop } from './stage'

const RANK: Record<Rarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3 }
export const badgeRank = (r: Rarity) => RANK[r]
const LIGHTS = ['#ffe0c2', '#d2fbff', '#e9dfff', '#ffe3c4']

export interface BadgeScene {
  id: string
  rarity: Rarity
  color: string
  still: boolean
  /** Platz über dem Text (CSS-Pixel) */
  space: () => number
  onLand: () => void
}

/** Das Abzeichen kommt wie eine Münze angewirbelt und rastet ein */
const LAND = 0.95
const REST = 14

export function playBadge(cv: HTMLCanvasElement, o: BadgeScene, onError: () => void): () => void {
  let stopped = false
  let loop: Loop | null = null
  let cleanup = () => {}
  const fail = (e: unknown) => {
    console.warn('Abzeichen-Bild nicht möglich', e)
    if (!stopped) onError()
  }

  const run = async () => {
    const im = await loadImage(`abzeichen/${o.id}`)
    if (stopped) return
    const g = cv.getContext('2d')!
    const density = Math.min(2.5, window.devicePixelRatio || 1)
    const R = RANK[o.rarity], c = o.color, l = LIGHTS[R]
    const glow = glowOf(tinted(im, c), 12), white = tinted(im, '#ffffff'), dark = tinted(im, alpha('#05060c', 0.55)), sheen = sheet(im.width, im.height)
    const beams = rays(R === 3 ? ['#ff8a3d', '#ffd84d', '#ff4d7d'] : [l, c], 26)
    const wash = orb([[0, alpha(c, 1)], [0.45, alpha(c, 0.3)], [1, alpha(c, 0)]])
    const flash = orb([[0, 'rgba(255,255,255,.55)'], [1, alpha(c, 0)]])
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
      unit = Math.min(W / 360, space / 340, 1.35)
      Y = space * 0.52
    }
    layout()

    let t = o.still ? LAND + 9 : 0, landed = false
    const S = 276 + R * 12
    const draw = (dt: number) => {
      t += dt
      const s = t - LAND, on = s >= 0
      if (on && !landed) {
        landed = true
        if (!o.still) sparks.burst(0, 0, 70 + R * 50, [c, l, '#ffffff', '#ffd84d'], 0.75 + R * 0.2)
        o.onLand()
      }
      g.setTransform(density, 0, 0, density, 0, 0)
      g.fillStyle = '#06070e'
      g.fillRect(0, 0, W, H)
      const reach = Math.max(W, 800 * unit)
      put(g, wash, W / 2, Y, reach, reach, on ? 0.45 : 0.2 * t)
      const shake = on && s < 0.35 && !o.still ? (1 - s / 0.35) * (5 + R * 3) : 0
      g.translate(W / 2 + (Math.random() - 0.5) * shake, Y + (Math.random() - 0.5) * shake)
      g.scale(unit, unit)
      if (on) {
        g.save()
        g.rotate(t * 0.07)
        light(g, beams, 0, 0, 700, 700, clamp(s / 0.4) * (0.5 + R * 0.12))
        g.restore()
      }
      const p = clamp(t / LAND)
      const turn = on ? 1 : Math.cos((1 - out3(p)) * TAU * 2.5)
      const z = S * (on ? 1 + Math.exp(-s * 7) * Math.sin(s * 30) * 0.06 : 0.35 + 0.65 * back(p * p))
      const y = on ? (o.still ? 0 : Math.sin(s * 1.4) * 4) : (1 - p) * 120
      halo(g, glow, im.width, 0, y, z, on ? 0.75 : 0.35 * p)
      g.save()
      g.translate(0, y)
      g.scale(Math.abs(turn) < 0.04 ? 0.04 : turn, 1)
      put(g, im, 0, 0, z, z, clamp(t / 0.15))
      if (!on) put(g, dark, 0, 0, z, z, 1 - Math.abs(turn))
      if (on && !o.still) {
        if (s < 0.2) light(g, white, 0, 0, z, z, (1 - s / 0.2) * 0.6)
        const m = s < 0.6 ? -1 : (s - 0.6) % 3.8
        if (m > 0 && m < 1) light(g, shine(im, sheen, m), 0, 0, z, z, 0.6)
      }
      g.restore()
      if (on && !o.still) {
        for (const delay of R > 1 ? [0, 0.13, 0.26] : [0]) wave(g, 0, 0, (s - delay) / 0.75, 280, l)
        light(g, flash, 0, 0, 440, 440, clamp(1 - s / 0.35))
      }
      sparks.draw(g, dt)
      g.setTransform(density, 0, 0, density, 0, 0)
      if (!o.still) dust(g, W, H, t, dt, l)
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
