import { audio } from './sound'

/**
 * Klänge der Mine. Alles wird im Gerät berechnet (keine Dateien, offline) und einmal als Puffer
 * vorbereitet. So können beim Verkauf viele Münzen gleichzeitig klingen, ohne dass das Handy ruckelt.
 */
type Coin = 'coin0' | 'coin1' | 'coin2' | 'coin3' | 'coin4' | 'coin5' | 'coin6' | 'coin7'
type Kind = Coin | 'pour' | 'vein' | 'anvil' | 'deep' | 'creak' | 'reveal' | 'smelt' | 'charge' | 'riser' | 'open0' | 'open1' | 'open2' | 'open3' | 'strike' | 'shatter' | 'loot' | 'rest' | 'record' | 'level' | 'goal'

const TAU = Math.PI * 2
const RATE = 44100
const buffers = new Map<Kind, AudioBuffer>()
let bus: { dry: GainNode; wet: GainNode } | null = null

/** Summe ausklingender Teiltöne: [Frequenz, Lautstärke, Ausklingzeit, Startzeit] */
type Partial4 = [number, number, number, number?]
function tones(out: Float32Array, partials: Partial4[]) {
  for (const [f, a, tau, at = 0] of partials) {
    const from = Math.floor(at * RATE)
    for (let i = from; i < out.length; i++) {
      const t = (i - from) / RATE
      const env = Math.exp(-t / tau) * Math.min(1, t / 0.0012)
      if (t > 0.01 && env < 0.0004) break
      out[i] += Math.sin(TAU * f * t) * a * env
    }
  }
}
/** Rauschen mit einfachem Tief- und Hochpass */
function noise(out: Float32Array, at: number, len: number, amp: number, low: number, high: number) {
  let lp = 0, hp = 0
  const a = 1 - Math.exp((-TAU * low) / RATE)
  const b = 1 - Math.exp((-TAU * high) / RATE)
  const from = Math.floor(at * RATE)
  for (let i = 0; i < len * RATE * 5 && from + i < out.length; i++) {
    lp += a * (Math.random() * 2 - 1 - lp)
    hp += b * (lp - hp)
    out[from + i] += (lp - hp) * amp * Math.exp(-i / (len * RATE)) * Math.min(1, i / 30)
  }
}
/** Dumpfer Schlag mit fallender Tonhöhe */
function thump(out: Float32Array, at: number, f0: number, f1: number, amp: number, tau: number) {
  let ph = 0
  const from = Math.floor(at * RATE)
  for (let i = 0; from + i < out.length; i++) {
    const t = i / RATE
    const env = Math.exp(-t / tau)
    if (env < 0.001) break
    ph += (TAU * (f1 + (f0 - f1) * Math.exp(-t / 0.03))) / RATE
    out[from + i] += Math.sin(ph) * amp * env * Math.min(1, t / 0.002)
  }
}

/**
 * Eigenschwingungen einer runden Metallscheibe: [Verhältnis, Lautstärke, Ausklingzeit]. Diese schiefen
 * Verhältnisse machen den Unterschied zwischen "Münze" und "Glocke" oder "Spielautomat".
 */
const DISC = [[1, 0.3, 0.085], [1.73, 0.2, 0.06], [2.33, 0.17, 0.05], [3.91, 0.06, 0.028], [4.11, 0.05, 0.024]] as const
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

/** Ausklingender Sinus als Rückkopplung: nur zwei Multiplikationen je Wert, damit es am Handy nicht hakt */
function ping(o: Float32Array, at: number, f: number, amp: number, tau: number) {
  const w = (TAU * f) / RATE
  const d = Math.exp(-1 / (tau * RATE))
  const a = 2 * d * Math.cos(w)
  const b = d * d
  const from = Math.floor(at * RATE)
  const to = Math.min(o.length, from + Math.floor(tau * 6 * RATE))
  let y1 = 0
  let y2 = (-amp * Math.sin(w)) / d
  for (let i = from; i < to; i++) {
    const y = a * y1 - b * y2
    o[i] += y
    y2 = y1
    y1 = y
  }
}

/** Eine Münze trifft auf eine andere. `ring` = wie frei sie schwingt (im Haufen wenig, in der Luft viel) */
function hit(o: Float32Array, at: number, f: number, amp: number, ring = 1) {
  noise(o, at, 0.0015, 0.5 * amp, 9000, 2500)
  for (const [ratio, a, tau] of DISC) {
    const level = a * amp * rnd(0.55, 1.2) // jeder Aufprall regt andere Schwingungen an
    const freq = f * ratio * rnd(0.985, 1.015)
    // Echte Münzen sind nie ganz rund: zwei fast gleiche Töne geben das typische Schwirren
    ping(o, at, freq, level, tau * ring)
    ping(o, at, freq * rnd(1.006, 1.014), level * 0.6, tau * ring * 0.9)
  }
}
/** Münze fällt auf den Haufen: Aufprall und ein paar immer schnellere, leisere Hüpfer */
function drop(o: Float32Array, at: number, f: number, amp: number, hops: number) {
  let t = at
  let gap = rnd(0.045, 0.07)
  for (let i = 0; i <= hops; i++) {
    hit(o, t, f * rnd(0.98, 1.02), amp * 0.62 ** i, i === hops ? 1 : 0.6)
    t += gap
    gap *= 0.68
  }
}
/** Verschieden große Münzen */
const SIZES = [2150, 2480, 2790, 3120, 2320, 2640, 2960, 3380]
const coins = Object.fromEntries(
  SIZES.map((f, i) => [`coin${i}`, [0.55, (o: Float32Array) => { drop(o, 0, f, 0.8, 1 + (i % 3)); if (i % 2) hit(o, rnd(0.02, 0.04), SIZES[(i + 3) % 8], 0.4, 0.7) }]]),
) as Record<Coin, [number, (o: Float32Array) => void]>

const RENDER = {
  ...coins,
  // Zum Schluss: ein ganzer Schwall Münzen prasselt auf den Haufen, die letzte kreiselt aus
  pour: [2.6, (o) => {
    thump(o, 0, 150, 65, 0.5, 0.09)
    noise(o, 0, 0.12, 0.3, 5000, 1200)
    for (let i = 0; i < 46; i++) {
      const p = i / 46
      drop(o, 1.05 * p ** 1.5 + rnd(0, 0.03), SIZES[i % 8] * rnd(0.94, 1.06), 0.42 * (1 - p * 0.55), i % 3 ? 0 : 1)
    }
    let t = 1.2
    for (let gap = 0.1, amp = 0.3; gap > 0.016; gap *= 0.87, amp *= 0.92) { hit(o, t, 2480, amp, 0.55); t += gap }
  }],
  vein: [1.8, (o) => {
    noise(o, 0, 0.03, 1.4, 5200, 300)
    thump(o, 0, 180, 52, 0.8, 0.16)
    ;[1047, 1319, 1568, 2093, 2637, 3136].forEach((f, i) => tones(o, [[f, 0.16, 0.32, 0.07 * i], [f * 2.003, 0.07, 0.2, 0.07 * i]]))
  }],
  anvil: [1.5, (o) => {
    ;[0, 0.17, 0.42].forEach((at, i) => {
      const a = i === 2 ? 1 : 0.55
      noise(o, at, 0.006, a, 12000, 2500)
      thump(o, at, 240, 95, 0.45 * a, 0.05)
      tones(o, [[1244 + i * 180, 0.24 * a, 0.22, at], [1967 + i * 280, 0.18 * a, 0.28, at], [3180 + i * 440, 0.12 * a, 0.18, at], [5020, 0.07 * a, 0.1, at]])
    })
  }],
  deep: [2.4, (o) => {
    for (const at of [0, 0.24, 0.5]) { noise(o, at, 0.05, 1.1, 1500, 120); thump(o, at, 130, 40, 0.8, 0.13) }
    noise(o, 0.5, 0.28, 0.6, 900, 90) // Geröll
    ;[392, 523, 659, 784, 1047].forEach((f, i) => tones(o, [[f, 0.13, 0.55, 0.78 + i * 0.075], [f * 2.002, 0.05, 0.4, 0.78 + i * 0.075]]))
  }],
  creak: [0.9, (o) => {
    let ph = 0
    for (let i = 0; i < 0.62 * RATE; i++) {
      const t = i / RATE
      ph += (95 + 75 * t + 22 * Math.sin(t * 31)) / RATE
      const saw = (ph % 1) * 2 - 1
      o[i] += saw * 0.13 * Math.sin((Math.PI * t) / 0.62) * (0.6 + 0.4 * Math.sin(t * 190))
    }
    noise(o, 0.6, 0.02, 0.9, 2600, 200)
    thump(o, 0.6, 150, 70, 0.5, 0.06)
  }],
  reveal: [2.4, (o) => {
    thump(o, 0, 110, 45, 0.7, 0.25)
    ;[523, 784, 1047, 1319, 1568, 2093].forEach((f, i) => tones(o, [[f, 0.14, 0.7, i * 0.06], [f * 1.003, 0.09, 0.6, i * 0.06], [f * 3.01, 0.03, 0.2, i * 0.06]]))
    for (let i = 0; i < 18; i++) tones(o, [[2600 + ((i * 1777) % 4200), 0.03, 0.1, 0.4 + i * 0.05]])
  }],
} as Record<Kind, [number, (o: Float32Array) => void]>

/** Eine Schwingung als Tabelle: Klangfarbe aus Obertönen, danach kostet jeder Ton fast nichts */
function wave(harmonics: readonly number[]): Float32Array {
  const t = new Float32Array(2049)
  for (let i = 0; i <= 2048; i++) harmonics.forEach((a, k) => { t[i] += a * Math.sin((TAU * (k + 1) * i) / 2048) })
  return t
}
const BRASS = wave([1, 0.72, 0.55, 0.4, 0.28, 0.2, 0.13, 0.08, 0.05])
const CHOIR = wave([1, 0.45, 0.16, 0.2, 0.06, 0.03])
/** Gehaltener Akkord: je Ton drei leicht verstimmte Stimmen, das klingt nach vielen */
function chord(o: Float32Array, wav: Float32Array, at: number, freqs: readonly number[], amp: number, attack: number, hold: number, release: number) {
  const from = Math.floor(at * RATE)
  const to = Math.min(o.length, from + Math.floor((hold + release * 5) * RATE))
  for (const f of freqs) for (const [det, vib] of [[1, 5.1], [1.0045, 4.6], [0.9958, 5.6]] as const) {
    let ph = Math.random() * 2048
    let env = 0
    // Lautstärke und Vibrato nur alle 64 Werte neu rechnen, das hört man nicht und das Handy dankt es
    for (let i = from; i < to; i += 64) {
      const t = (i + 64 - from) / RATE
      const next = amp * Math.min(1, t / attack) * (t > hold ? Math.exp(-(t - hold) / release) : 1)
      const step = ((f * det * 2048) / RATE) * (1 + 0.003 * Math.sin(TAU * vib * t))
      const slope = (next - env) / 64
      const end = Math.min(to, i + 64)
      for (let j = i; j < end; j++) {
        ph += step
        if (ph >= 2048) ph -= 2048
        env += slope
        o[j] += wav[ph | 0] * env
      }
    }
  }
}
/** Klare Glocke */
function bell(o: Float32Array, at: number, f: number, amp: number, tau: number) {
  ping(o, at, f, amp, tau)
  ping(o, at, f * 1.002, amp * 0.6, tau)
  ping(o, at, f * 2.01, amp * 0.35, tau * 0.6)
  ping(o, at, f * 3.02, amp * 0.18, tau * 0.35)
}
/** Tiefer Einschlag mit Druckwelle und Becken */
function boom(o: Float32Array, at: number, amp: number, tau: number, crash: number) {
  thump(o, at, 190, 36, amp, tau)
  thump(o, at, 95, 52, amp * 0.6, tau * 0.6)
  noise(o, at, 0.02, amp * 1.4, 4000, 150)
  noise(o, at, crash, amp * 0.5, 14000, 4500)
  noise(o, at, crash * 0.7, amp * 0.55, 1100, 60)
}
/** Glitzern: viele kleine Glöckchen, die nach oben laufen */
function glitter(o: Float32Array, at: number, len: number, n: number, amp: number) {
  const scale = [1047, 1175, 1319, 1568, 1760]
  for (let i = 0; i < n; i++) {
    const p = i / n
    bell(o, at + p * len + rnd(0, 0.03), scale[(i * 3) % 5] * 2 ** Math.min(2, Math.floor(p * 3)), amp * (1 - p * 0.6) * rnd(0.6, 1), rnd(0.12, 0.3))
  }
}

Object.assign(RENDER, {
  // Spitzhacke auf den Riesenblock: harter Anriss, Wucht im Bauch, Stahl und nachrieselnder Stein
  strike: [1.1, (o) => {
    noise(o, 0, 0.004, 2.4, 12000, 1800) // Anriss
    noise(o, 0, 0.035, 1.5, 3400, 180) // Stein bricht
    thump(o, 0, 160, 42, 1.25, 0.13)
    thump(o, 0, 320, 110, 0.5, 0.04)
    tones(o, [[913, 0.16, 0.09], [1531, 0.13, 0.07], [2383, 0.1, 0.055], [3697, 0.06, 0.035]]) // Stahl
    for (let i = 0; i < 22; i++) {
      const p = i / 22
      noise(o, 0.05 + p * 0.5 + rnd(0, 0.04), rnd(0.002, 0.012), rnd(0.25, 0.8) * (1 - p), rnd(1600, 5200), rnd(200, 900)) // Brocken
    }
    thump(o, 0.11, 90, 50, 0.3, 0.07)
  }],
  // Der Block zerspringt: Explosion, Geröll und Kristallklirren
  shatter: [3, (o) => {
    boom(o, 0, 1.5, 0.45, 0.45)
    noise(o, 0, 0.05, 2, 9000, 300)
    for (let i = 0; i < 60; i++) {
      const p = i / 60
      noise(o, 0.04 + p ** 1.4 * 1.5 + rnd(0, 0.05), rnd(0.003, 0.025), rnd(0.3, 1) * (1 - p * 0.8), rnd(1200, 6000), rnd(150, 900))
      if (i % 4 === 0) thump(o, 0.1 + p * 1.1, rnd(110, 190), 48, 0.35 * (1 - p), 0.05)
    }
    for (let i = 0; i < 16; i++) bell(o, 0.03 + rnd(0, 0.5), rnd(2200, 5200), rnd(0.03, 0.08), rnd(0.08, 0.25))
    glitter(o, 0.35, 1.3, 18, 0.1)
  }],
  // Alles Erz der Übung auf einmal: Stein platzt auf, Brocken prasseln, darüber ein aufsteigender Glanz
  loot: [2.4, (o) => {
    thump(o, 0, 150, 48, 0.9, 0.16)
    noise(o, 0, 0.05, 1.1, 5200, 250)
    for (let i = 0; i < 34; i++) {
      const p = i / 34
      const t = 0.08 + p ** 1.3 * 0.95 + rnd(0, 0.03)
      noise(o, t, rnd(0.002, 0.008), rnd(0.35, 0.8) * (1 - p * 0.7), rnd(2600, 7000), rnd(500, 1500))
      ping(o, t, rnd(1500, 3600), 0.09 * (1 - p * 0.6), rnd(0.02, 0.06)) // Kristall auf Kristall
    }
    ;[523, 659, 784, 1047, 1319].forEach((f, i) => bell(o, 0.16 + i * 0.085, f, 0.2, 0.5))
    glitter(o, 0.55, 0.9, 14, 0.07)
  }],
  // Erz im Ofen: Zischen, Knistern und ein warmer Ton, wenn der Barren fertig ist
  smelt: [1.1, (o) => {
    noise(o, 0, 0.16, 0.5, 7000, 2200)
    for (let i = 0; i < 9; i++) noise(o, rnd(0.02, 0.45), 0.003, rnd(0.4, 1), 6000, 900)
    thump(o, 0, 90, 60, 0.4, 0.12)
    hit(o, 0.46, 1240, 0.6, 2.6)
    bell(o, 0.46, 988, 0.16, 0.3)
  }],
  // Schlag von innen gegen den Deckel
  charge: [1.1, (o) => {
    thump(o, 0, 170, 48, 1, 0.14)
    noise(o, 0, 0.012, 1.4, 3200, 250)
    noise(o, 0.03, 0.05, 0.4, 1800, 300)
    ping(o, 0, 311, 0.28, 0.1)
    for (const [f, a] of [[523, 0.2], [784, 0.15], [1047, 0.1]]) bell(o, 0.02, f, a, 0.32)
  }],
  // Spannung: Rauschen und Ton steigen an und brechen ab
  riser: [1.3, (o) => {
    let ph = 0, lp = 0, hp = 0
    for (let i = 0; i < o.length; i++) {
      const p = i / o.length
      ph += (110 * 2 ** (p * 3.2)) / RATE
      const n = Math.random() * 2 - 1
      lp += (0.04 + 0.5 * p * p) * (n - lp)
      hp += (0.01 + 0.2 * p) * (lp - hp)
      const pulse = 0.6 + 0.4 * Math.sin(TAU * (5 * p + 11 * p * p) * 1.3)
      o[i] += ((lp - hp) * 0.75 + BRASS[((ph % 1) * 2048) | 0] * 0.1 + BRASS[(((ph * 1.5) % 1) * 2048) | 0] * 0.07) * p ** 1.6 * pulse
    }
  }],
  // Gewöhnlich: Deckel auf, kurzer heller Dreiklang
  open0: [1.6, (o) => {
    thump(o, 0, 150, 62, 0.7, 0.1)
    noise(o, 0, 0.02, 0.8, 2600, 200)
    ;[523, 659, 784].forEach((f, i) => bell(o, 0.05 + i * 0.075, f, 0.28, 0.32))
  }],
  // Episch: Einschlag, Lauf nach oben, Glitzern
  open1: [2.8, (o) => {
    boom(o, 0, 0.8, 0.22, 0.16)
    ;[392, 523, 659, 784, 988, 1319].forEach((f, i) => bell(o, 0.06 + i * 0.07, f, 0.26, 0.5))
    chord(o, CHOIR, 0.05, [262, 392, 494, 659], 0.045, 0.08, 0.7, 0.35)
    glitter(o, 0.5, 0.9, 14, 0.09)
  }],
  // Legendär: Fanfare mit Bläsern
  open2: [4.2, (o) => {
    boom(o, 0, 1.1, 0.38, 0.34)
    chord(o, BRASS, 0.02, [196, 392, 494, 587], 0.05, 0.012, 0.13, 0.04)
    chord(o, BRASS, 0.24, [196, 392, 494, 587], 0.05, 0.012, 0.1, 0.04)
    boom(o, 0.46, 0.85, 0.4, 0.4)
    chord(o, BRASS, 0.46, [131, 262, 523, 659, 784, 1047], 0.05, 0.02, 1.3, 0.35)
    chord(o, CHOIR, 0.46, [262, 330, 392, 523], 0.035, 0.1, 1.6, 0.4)
    ;[1047, 1319, 1568, 2093].forEach((f, i) => bell(o, 0.5 + i * 0.09, f, 0.18, 0.7))
    glitter(o, 0.9, 1.7, 30, 0.1)
  }],
  // Mythisch: drei große Akkorde mit Chor, der letzte bricht auf
  open3: [6.4, (o) => {
    boom(o, 0, 1.4, 0.7, 0.5)
    const steps: ReadonlyArray<readonly [number, readonly number[], number]> = [[0, [104, 208, 415, 523, 622], 0.78], [0.9, [117, 233, 466, 587, 698], 0.78], [1.8, [131, 262, 523, 659, 784, 1047, 1319], 2.3]]
    for (const [at, notes, hold] of steps) {
      if (at) boom(o, at, at > 1 ? 1.4 : 0.8, at > 1 ? 0.7 : 0.35, at > 1 ? 0.6 : 0.25)
      chord(o, BRASS, at, notes, 0.045, 0.03, hold, 0.12 + at * 0.16)
      chord(o, CHOIR, at, notes.map((f) => f * 2), 0.024, 0.14, hold, 0.2 + at * 0.2)
    }
    ;[1047, 1319, 1568, 2093, 2637, 3136].forEach((f, i) => bell(o, 1.85 + i * 0.1, f, 0.2, 0.9))
    glitter(o, 0.2, 1.4, 18, 0.07)
    glitter(o, 2.4, 2.8, 56, 0.11)
  }],
  // Pause vorbei: zwei Schläge auf Stahl, hell genug für ein lautes Studio
  rest: [2.2, (o) => {
    for (const [at, a] of [[0, 0.75], [0.34, 1]]) {
      noise(o, at, 0.004, 1.1 * a, 11000, 2200)
      thump(o, at, 210, 88, 0.55 * a, 0.06)
      for (const [f, level, tau] of [[587, 0.3, 0.55], [1174, 0.2, 0.42], [1583, 0.17, 0.3], [2349, 0.12, 0.22], [3297, 0.07, 0.12]]) {
        ping(o, at, f, level * a, tau)
        ping(o, at, f * 1.004, level * a * 0.6, tau)
      }
    }
    chord(o, CHOIR, 0.36, [294, 440, 587], 0.03, 0.06, 0.5, 0.3)
  }],
  // Rekord: Kristall klingt auf, dann öffnet sich der Akkord
  record: [3.2, (o) => {
    boom(o, 0, 0.6, 0.2, 0.12)
    ;[392, 587, 784, 1175, 1568].forEach((f, i) => bell(o, 0.02 + i * 0.055, f, 0.24, 0.7))
    chord(o, CHOIR, 0.04, [196, 392, 494, 587, 784], 0.045, 0.05, 0.55, 0.12)
    boom(o, 0.62, 0.5, 0.25, 0.2)
    chord(o, CHOIR, 0.62, [220, 440, 554, 659, 880], 0.05, 0.04, 1, 0.4)
    ;[880, 1319, 1760, 2217].forEach((f, i) => bell(o, 0.64 + i * 0.06, f, 0.2, 0.8))
    glitter(o, 0.8, 1.3, 24, 0.09)
  }],
  // Level-Up: drei Stufen Bläser nach oben, dann der große Einschlag
  level: [3.4, (o) => {
    thump(o, 0, 150, 60, 0.7, 0.12)
    ;[[147, 294, 440], [175, 349, 523], [196, 392, 587]].forEach((notes, i) => {
      chord(o, BRASS, i * 0.16, notes, 0.05, 0.012, 0.09, 0.035)
      bell(o, i * 0.16, notes[2] * 2, 0.2, 0.3)
    })
    boom(o, 0.52, 0.95, 0.36, 0.3)
    chord(o, BRASS, 0.52, [147, 294, 440, 587, 740, 880], 0.045, 0.018, 0.95, 0.3)
    chord(o, CHOIR, 0.52, [294, 440, 587, 740], 0.035, 0.08, 1.3, 0.4)
    ;[1175, 1480, 1760, 2349].forEach((f, i) => bell(o, 0.56 + i * 0.08, f, 0.18, 0.7))
    glitter(o, 0.85, 1.4, 22, 0.09)
  }],
  // Ziel geschafft: Der Pfeil fliegt (0,48 s), schlägt ein, zittert nach, dann ein heller Akkord
  goal: [3, (o) => {
    const hitAt = 0.48
    let lp = 0, hp = 0
    const n = Math.floor(hitAt * RATE)
    for (let i = 0; i < n; i++) {
      const p = i / n
      lp += (0.05 + 0.4 * p * p) * (Math.random() * 2 - 1 - lp)
      hp += (0.02 + 0.12 * p) * (lp - hp)
      o[i] += (lp - hp) * 1.5 * p ** 2.2
    }
    noise(o, hitAt, 0.006, 1.6, 9000, 900)
    noise(o, hitAt, 0.03, 0.8, 2400, 200)
    thump(o, hitAt, 260, 70, 1.05, 0.09)
    thump(o, hitAt, 120, 58, 0.6, 0.14)
    let ph = 0
    for (let i = 0; i < 0.5 * RATE; i++) {
      const t = i / RATE
      const wobble = Math.sin(TAU * 24 * t)
      ph += (TAU * (88 + 10 * wobble)) / RATE
      o[n + i] += Math.sin(ph) * 0.2 * Math.exp(-t / 0.13) * (1 + wobble)
    }
    ;[659, 831, 988, 1319].forEach((f, i) => bell(o, hitAt + 0.1 + i * 0.07, f, 0.26, 0.65))
    chord(o, CHOIR, hitAt + 0.1, [330, 494, 659, 831], 0.04, 0.06, 0.8, 0.35)
    glitter(o, hitAt + 0.4, 1, 16, 0.09)
  }],
} satisfies Partial<Record<Kind, [number, (o: Float32Array) => void]>>)

const LOUD = new Set<Kind>(['charge', 'strike', 'shatter', 'loot', 'open0', 'open1', 'open2', 'open3', 'rest', 'record', 'level', 'goal'])

function buffer(c: AudioContext, kind: Kind): AudioBuffer {
  let b = buffers.get(kind)
  if (!b) {
    const [sec, draw] = RENDER[kind]
    b = c.createBuffer(1, Math.ceil(sec * RATE), RATE)
    const data = b.getChannelData(0)
    draw(data)
    // Große Einschläge weich begrenzen: laut und voll, aber ohne Kratzen
    if (LOUD.has(kind)) for (let i = 0; i < data.length; i++) data[i] = 1.15 * Math.tanh(data[i] / 1.15)
    // Ende weich ausblenden, damit nichts knackt
    const fade = Math.min(data.length, 900)
    for (let i = 0; i < fade; i++) data[data.length - 1 - i] *= i / fade
    buffers.set(kind, b)
  }
  return b
}

/** Kompressor gegen Übersteuern und ein kurzer Raumhall, damit es nach Höhle klingt */
function output(c: AudioContext) {
  if (bus) return bus
  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -16
  comp.ratio.value = 5
  comp.connect(c.destination)
  // Der Hall braucht genau die Abtastrate des Geräts (Handys meist 48000)
  const ir = c.createBuffer(2, Math.round(c.sampleRate * 1.3), c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < d.length; i++) {
      lp += 0.35 * (Math.random() * 2 - 1 - lp)
      d[i] = lp * Math.exp(-i / (c.sampleRate * 0.26))
    }
  }
  const rev = c.createConvolver()
  rev.buffer = ir
  const dry = c.createGain()
  const wet = c.createGain()
  wet.gain.value = 0.22
  dry.connect(comp)
  dry.connect(rev)
  rev.connect(wet).connect(comp)
  bus = { dry, wet }
  return bus
}

export function mineSound(enabled: boolean, kind: Kind, o: { rate?: number; volume?: number; pan?: number } = {}): void {
  if (!enabled) return
  try {
    play(kind, o)
  } catch (e) {
    console.warn('Ton nicht möglich', e) // Ein Tonproblem darf nie die Anzeige stoppen
  }
}

function play(kind: Kind, o: { rate?: number; volume?: number; pan?: number }): void {
  const c = audio()
  if (!c) return
  const src = c.createBufferSource()
  src.buffer = buffer(c, kind)
  src.playbackRate.value = o.rate ?? 1
  const g = c.createGain()
  g.gain.value = (o.volume ?? 1) * 0.55
  if (o.pan) {
    const p = c.createStereoPanner()
    p.pan.value = o.pan
    src.connect(g).connect(p).connect(output(c).dry)
  } else src.connect(g).connect(output(c).dry)
  src.start()
}

const COINS = Object.keys(coins) as Coin[]
let last = -1

/** Eine Münze des laufenden Verkaufs, nie zweimal dieselbe. Gibt den Abstand bis zur nächsten zurück (ms). */
export function saleTick(enabled: boolean, progress: number): number {
  last = (last + 1 + Math.floor(Math.random() * (COINS.length - 1))) % COINS.length
  mineSound(enabled, COINS[last], { rate: 0.94 + Math.random() * 0.1, volume: 0.45 + progress * 0.15 + Math.random() * 0.2, pan: Math.random() - 0.5 })
  return (120 - progress * 60) * (0.7 + Math.random() * 0.6) // leicht unregelmäßig wie echtes Klimpern
}
export const saleEnd = (enabled: boolean) => mineSound(enabled, 'pour')

/** Vorher berechnen, damit der erste Ton ohne Verzögerung kommt. */
export function warm(enabled: boolean, kinds: readonly Kind[]): void {
  const c = enabled ? audio() : null
  if (c) for (const k of kinds) buffer(c, k)
}
export const warmSounds = (enabled: boolean): void => warm(enabled, [...COINS, 'pour'])
