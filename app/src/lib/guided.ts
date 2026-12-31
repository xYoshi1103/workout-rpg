/** Mittelwert im Quadrat mit Radius r um jeden Punkt, am Rand entsprechend kleiner */
function boxMean(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const sum = new Float64Array((w + 1) * (h + 1))
  for (let y = 0; y < h; y++) {
    let row = 0
    for (let x = 0; x < w; x++) {
      row += src[y * w + x]
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row
    }
  }
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1)
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1)
      out[y * w + x] = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((y1 - y0) * (x1 - x0))
    }
  }
  return out
}

/**
 * Geführter Filter: zieht die grobe Maske an die echten Kanten im Bild.
 * `eps` klein = folgt auch schwachen Kanten.
 */
export function guidedFilter(guide: Float32Array, mask: Float32Array, w: number, h: number, r: number, eps: number): Float32Array {
  const n = w * h
  const mul = (a: Float32Array, b: Float32Array) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = a[i] * b[i]; return o }
  const mg = boxMean(guide, w, h, r), mm = boxMean(mask, w, h, r)
  const mgg = boxMean(mul(guide, guide), w, h, r), mgm = boxMean(mul(guide, mask), w, h, r)
  const a = new Float32Array(n), b = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    a[i] = (mgm[i] - mg[i] * mm[i]) / (mgg[i] - mg[i] * mg[i] + eps)
    b[i] = mm[i] - a[i] * mg[i]
  }
  const ma = boxMean(a, w, h, r), mb = boxMean(b, w, h, r)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) out[i] = Math.min(1, Math.max(0, ma[i] * guide[i] + mb[i]))
  return out
}

/** Schmaler, weicher Rand, etwas nach innen gelegt, damit kein Saum vom Hintergrund bleibt */
export const sharpen = (m: Float32Array): Float32Array => m.map((v) => {
  const t = Math.min(1, Math.max(0, (v - 0.35) / 0.45))
  return t * t * (3 - 2 * t)
})

/** Rechteck um den Körper mit etwas Luft. null, wenn nichts da ist oder der Körper das Bild schon füllt. */
export function bodyBox(m: Float32Array, w: number, h: number): { x: number; y: number; w: number; h: number } | null {
  let x0 = w, x1 = -1, y0 = h, y1 = -1
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x] > 0.5) {
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  if (x1 < 0) return null
  const px = Math.round((x1 - x0) * 0.12) + 4, py = Math.round((y1 - y0) * 0.12) + 4
  x0 = Math.max(0, x0 - px); y0 = Math.max(0, y0 - py)
  const bw = Math.min(w, x1 + px + 1) - x0, bh = Math.min(h, y1 + py + 1) - y0
  return bw * bh > w * h * 0.9 ? null : { x: x0, y: y0, w: bw, h: bh }
}

/**
 * Verbindet beide Durchgänge: die Kanten kommen aus dem genauen Ausschnitt,
 * wo der erste sich ganz sicher war, bleibt der Körper stehen. So entstehen keine Löcher.
 */
export function joinPasses(coarse: Float32Array, fine: Float32Array, w: number, box: { x: number; y: number; w: number; h: number }): Float32Array {
  const out = new Float32Array(coarse.length)
  for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) {
    const i = (y + box.y) * w + x + box.x
    out[i] = Math.max(fine[y * box.w + x], Math.min(1, Math.max(0, (coarse[i] - 0.85) / 0.12)))
  }
  return out
}
