import { audio } from './sound'

/**
 * Klänge der Mine. Alles wird im Gerät berechnet (keine Dateien, offline) und einmal als Puffer
 * vorbereitet. So können beim Verkauf viele Münzen gleichzeitig klingen, ohne dass das Handy ruckelt.
 */
type Kind = 'clink0' | 'clink1' | 'clink2' | 'bell' | 'reel' | 'wood' | 'endBag' | 'endBell' | 'endReel' | 'endWood' | 'pick' | 'vein' | 'anvil' | 'deep' | 'creak' | 'reveal'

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

/** Gedämpfte Münze: tief, kurz und weich. Hohe, lange Töne klingen auf Handylautsprechern schnell schrill. */
const clink = (o: Float32Array, f: number, amp = 1, at = 0) => {
  noise(o, at, 0.006, 0.55 * amp, 4200, 900)
  tones(o, [[f, 0.3 * amp, 0.055, at], [f * 1.5, 0.16 * amp, 0.045, at], [f * 2.4, 0.07 * amp, 0.025, at], [f * 1.122, 0.14 * amp, 0.05, at + 0.03]])
}
/** Warmer Schlussakkord */
const chord = (o: Float32Array, notes: number[], amp: number, tau: number, at: number, gap: number) =>
  notes.forEach((f, i) => tones(o, [[f, amp, tau, at + i * gap], [f * 2.001, amp * 0.22, tau * 0.5, at + i * gap]]))

const RENDER: Record<Kind, [number, (o: Float32Array) => void]> = {
  clink0: [0.35, (o) => clink(o, 1175)],
  clink1: [0.35, (o) => clink(o, 1319)],
  clink2: [0.35, (o) => clink(o, 988)],
  bell: [0.9, (o) => tones(o, [[523.25, 0.42, 0.2], [1046.5, 0.1, 0.11], [1569.8, 0.035, 0.05]])],
  reel: [0.12, (o) => { noise(o, 0, 0.005, 1.1, 2400, 300); thump(o, 0, 290, 150, 0.5, 0.014) }],
  wood: [0.6, (o) => { noise(o, 0, 0.004, 0.4, 1800, 200); tones(o, [[261.6, 0.55, 0.15], [1020, 0.1, 0.028], [523.25, 0.08, 0.07]]) }],
  endBag: [2, (o) => {
    // Schwerer Beutel fällt auf den Tisch, ein paar Münzen klimpern nach
    thump(o, 0, 170, 62, 1, 0.12)
    noise(o, 0, 0.03, 0.9, 1800, 150)
    ;[0.02, 0.07, 0.11, 0.18, 0.24, 0.34, 0.47, 0.64].forEach((at, i) => clink(o, [1175, 988, 1319, 1175, 1480, 988, 1319, 1175][i], 0.6 - i * 0.055, at))
    chord(o, [196, 293.7, 392, 493.9], 0.12, 0.5, 0.05, 0.02)
  }],
  endBell: [2.4, (o) => {
    thump(o, 0, 120, 60, 0.45, 0.2)
    chord(o, [261.6, 392, 523.3, 659.3, 784, 1046.5], 0.17, 0.6, 0, 0.065)
  }],
  endReel: [1.8, (o) => {
    noise(o, 0, 0.012, 1.3, 2000, 200)
    thump(o, 0, 190, 70, 0.9, 0.08)
    for (const at of [0.12, 0.3]) tones(o, [[1318.5, 0.24, 0.3, at], [2637, 0.07, 0.14, at], [1322, 0.12, 0.28, at]])
    chord(o, [329.6, 493.9, 659.3], 0.12, 0.45, 0.12, 0)
  }],
  endWood: [2.4, (o) => {
    thump(o, 0, 110, 55, 0.6, 0.18)
    chord(o, [130.8, 196, 329.6, 523.3], 0.24, 0.7, 0, 0.09)
  }],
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

/** Klänge für den Verkauf, wählbar in der Mine. `gap`: Abstand der Töne in ms, am Anfang und am Ende. */
export const SALE_SOUNDS = [
  { id: 'beutel', name: 'Münzbeutel', gap: [125, 70], kinds: ['clink0', 'clink1', 'clink2'], end: 'endBag' },
  { id: 'kristall', name: 'Kristall', gap: [140, 85], kinds: ['bell'], end: 'endBell' },
  { id: 'automat', name: 'Zählwerk', gap: [100, 48], kinds: ['reel'], end: 'endReel' },
  { id: 'ruhig', name: 'Ruhig', gap: [230, 150], kinds: ['wood'], end: 'endWood' },
] as const satisfies ReadonlyArray<{ id: string; name: string; gap: readonly [number, number]; kinds: readonly Kind[]; end: Kind }>
export type SaleSoundId = (typeof SALE_SOUNDS)[number]['id']

/** Unbekannte oder fehlende Auswahl = erster Klang */
export const saleSound = (id?: string) => SALE_SOUNDS.find((x) => x.id === id) ?? SALE_SOUNDS[0]

/** Fünftonleiter: egal in welcher Folge, es klingt nie schief */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]
const step = (progress: number) => 2 ** (SCALE[Math.min(SCALE.length - 1, Math.floor(progress * SCALE.length))] / 12)

/** Ein Ton des laufenden Verkaufs. Gibt den Abstand bis zum nächsten zurück (ms). */
export function saleTick(enabled: boolean, id: string | undefined, progress: number): number {
  const x = saleSound(id)
  const k = x.kinds[Math.floor(Math.random() * x.kinds.length)]
  if (x.id === 'kristall') mineSound(enabled, k, { rate: step(progress), volume: 0.6 })
  else if (x.id === 'ruhig') mineSound(enabled, k, { rate: step(progress * 0.75), volume: 0.8 })
  else if (x.id === 'automat') mineSound(enabled, k, { rate: 0.9 + progress * 0.35, volume: 0.6 })
  else mineSound(enabled, k, { rate: 0.9 + progress * 0.16 + Math.random() * 0.05, volume: 0.5 + Math.random() * 0.2, pan: Math.random() * 0.8 - 0.4 })
  return x.gap[0] + (x.gap[1] - x.gap[0]) * progress
}
export const saleEnd = (enabled: boolean, id: string | undefined) => mineSound(enabled, saleSound(id).end)

let demo = 0
/** Kurze Hörprobe. Eine neue bricht die alte ab. */
export function saleDemo(id: string): void {
  clearTimeout(demo)
  warmSounds(true, id)
  const start = performance.now()
  const next = () => {
    const p = (performance.now() - start) / 1400
    if (p >= 1) saleEnd(true, id)
    else demo = window.setTimeout(next, saleTick(true, id, p))
  }
  next()
}

/** Vorher berechnen, damit der erste Ton ohne Verzögerung kommt. */
export function warm(enabled: boolean, kinds: readonly Kind[]): void {
  const c = enabled ? audio() : null
  if (c) for (const k of kinds) buffer(c, k)
}
export function warmSounds(enabled: boolean, id?: string): void {
  const x = saleSound(id)
  warm(enabled, [...x.kinds, x.end])
}
