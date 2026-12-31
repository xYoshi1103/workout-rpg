import { describe, expect, it } from 'vitest'
import { bodyBox, guidedFilter, joinPasses, sharpen } from './guided'

const W = 40, H = 40
const make = (f: (x: number, y: number) => number) => Float32Array.from({ length: W * H }, (_, i) => f(i % W, Math.floor(i / W)))

describe('Freistellung', () => {
  it('zieht eine verrutschte Maske an die echte Kante', () => {
    const image = make((x) => (x < 20 ? 0.9 : 0.1))
    const out = sharpen(guidedFilter(image, make((x) => (x < 17 ? 1 : 0)), W, H, 7, 0.0008))
    // Punkt 18 fehlte in der Maske, gehört aber zum Körper. Punkt 21 ist Hintergrund.
    expect(out[20 * W + 18]).toBeGreaterThan(0.3)
    expect(out[20 * W + 21]).toBeLessThan(0.02)
  })
  it('findet das Rechteck um den Körper', () => {
    expect(bodyBox(make(() => 0), W, H)).toBeNull()
    expect(bodyBox(make(() => 1), W, H)).toBeNull()
    const b = bodyBox(make((x, y) => (x >= 15 && x <= 24 && y >= 10 && y <= 29 ? 1 : 0)), W, H)!
    expect(b.x).toBeLessThan(15)
    expect(b.x + b.w).toBeGreaterThan(24)
    expect(b.y + b.h).toBeLessThanOrEqual(H)
  })
  it('füllt Löcher nur dort, wo der erste Durchgang sicher war', () => {
    const box = { x: 10, y: 10, w: 2, h: 1 }
    const out = joinPasses(make((x) => (x === 10 ? 0.99 : 0.6)), Float32Array.from([0, 0]), W, box)
    expect(out[10 * W + 10]).toBe(1)
    expect(out[10 * W + 11]).toBe(0)
  })
})
