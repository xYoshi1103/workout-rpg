import { audio } from './sound'

/**
 * Klänge der Mine. Alles wird im Gerät berechnet (keine Dateien, offline) und einmal als Puffer
 * vorbereitet. So können beim Verkauf viele Münzen gleichzeitig klingen, ohne dass das Handy ruckelt.
 */
type Kind = 'coin0' | 'coin1' | 'coin2' | 'coin3' | 'tick' | 'pick' | 'vein' | 'cash' | 'anvil' | 'deep' | 'creak' | 'reveal'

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

/** Metall klingt durch unharmonische Teiltöne nach Metall */
const coin = (f: number): Partial4[] => [
  [f, 0.34, 0.1], [f * 1.506, 0.3, 0.13], [f * 2.31, 0.22, 0.07], [f * 2.93, 0.14, 0.05], [f * 1.012, 0.16, 0.12],
  [f * 1.19, 0.2, 0.09, 0.034], [f * 1.79, 0.15, 0.08, 0.034],
]

const RENDER: Record<Kind, [number, (o: Float32Array) => void]> = {
  coin0: [0.5, (o) => { noise(o, 0, 0.003, 0.5, 14000, 5000); tones(o, coin(2350)) }],
  coin1: [0.5, (o) => { noise(o, 0, 0.003, 0.5, 14000, 5000); tones(o, coin(2790)) }],
  coin2: [0.5, (o) => { noise(o, 0, 0.004, 0.4, 14000, 4500); tones(o, coin(2093)) }],
  coin3: [0.5, (o) => { noise(o, 0, 0.003, 0.5, 14000, 6000); tones(o, coin(3136)) }],
  tick: [0.05, (o) => { noise(o, 0, 0.004, 0.8, 9000, 1500); tones(o, [[1800, 0.2, 0.006]]) }],
  pick: [0.7, (o) => {
    noise(o, 0, 0.018, 1.5, 5200, 500)
    noise(o, 0.05, 0.05, 0.35, 3000, 700) // Bröckeln
    noise(o, 0.12, 0.04, 0.2, 2600, 800)
    thump(o, 0, 210, 78, 0.65, 0.07)
    tones(o, [[1480, 0.2, 0.12], [2237, 0.15, 0.09], [3520, 0.1, 0.06], [4710, 0.06, 0.04]])
  }],
  vein: [1.8, (o) => {
    noise(o, 0, 0.03, 1.4, 5200, 300)
    thump(o, 0, 180, 52, 0.8, 0.16)
    ;[1047, 1319, 1568, 2093, 2637, 3136].forEach((f, i) => tones(o, [[f, 0.16, 0.32, 0.07 * i], [f * 2.003, 0.07, 0.2, 0.07 * i]]))
  }],
  cash: [2.4, (o) => {
    // "Ka": Schublade
    noise(o, 0, 0.012, 1.2, 4200, 400)
    thump(o, 0, 160, 60, 0.6, 0.06)
    // "Tsching": zwei Glocken, leicht verstimmt, plus Akkord
    for (const [f, a] of [[2637, 0.2], [3951, 0.14], [5274, 0.07]] as const) tones(o, [[f, a, 0.55, 0.09], [f * 1.004, a * 0.7, 0.5, 0.09], [f * 2.76, a * 0.25, 0.12, 0.09]])
    noise(o, 0.09, 0.02, 0.5, 15000, 6000)
    thump(o, 0.09, 120, 44, 0.95, 0.24)
    for (const [i, f] of [523, 659, 784, 1047, 1319].entries()) tones(o, [[f, 0.1, 0.7, 0.1 + i * 0.012], [f * 2, 0.035, 0.4, 0.1 + i * 0.012]])
    for (let i = 0; i < 14; i++) tones(o, [[3000 + ((i * 1373) % 3600), 0.045, 0.09, 0.22 + i * 0.055]])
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
}

function buffer(c: AudioContext, kind: Kind): AudioBuffer {
  let b = buffers.get(kind)
  if (!b) {
    const [sec, draw] = RENDER[kind]
    b = c.createBuffer(1, Math.ceil(sec * RATE), RATE)
    const data = b.getChannelData(0)
    draw(data)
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

/** Zufällige Münze, `progress` (0 bis 1) hebt die Tonhöhe an: das Klimpern steigert sich. */
export function coinSound(enabled: boolean, progress: number): void {
  const k = (['coin0', 'coin1', 'coin2', 'coin3'] as const)[Math.floor(Math.random() * 4)]
  mineSound(enabled, k, { rate: 0.86 + progress * 0.34 + Math.random() * 0.06, volume: 0.4 + progress * 0.25, pan: Math.random() * 1.2 - 0.6 })
}

/** Vorher berechnen, damit der erste Ton ohne Verzögerung kommt. */
export function warmSounds(enabled: boolean, kinds: readonly Kind[] = ['coin0', 'coin1', 'coin2', 'coin3', 'cash']): void {
  const c = enabled ? audio() : null
  if (c) for (const k of kinds) buffer(c, k)
}
