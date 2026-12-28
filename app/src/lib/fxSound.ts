import { audio } from './sound'

/** Kurze, selbst erzeugte Klänge für Karten und Rückblick. */
export type Fx = 'tap' | 'whoosh' | 'reveal' | 'charge' | 'levelup'

let noise: AudioBuffer | null = null

function env(a: AudioContext, t: number, attack: number, dur: number, volume: number) {
  const g = a.createGain()
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(volume, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  g.connect(a.destination)
  return g
}

function bell(a: AudioContext, f: number, when: number, volume: number, dur: number) {
  const t = a.currentTime + when
  for (const [m, v, d] of [[1, 1, 1], [2.76, 0.35, 0.6], [5.4, 0.15, 0.3]]) {
    const o = a.createOscillator()
    o.frequency.value = f * m
    o.connect(env(a, t, 0.004, dur * d, volume * v))
    o.start(t)
    o.stop(t + dur)
  }
}

function hiss(a: AudioContext, when: number, dur: number, from: number, to: number, volume: number, q = 0.8) {
  if (!noise) {
    noise = a.createBuffer(1, a.sampleRate, a.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const t = a.currentTime + when
  const s = a.createBufferSource()
  const f = a.createBiquadFilter()
  s.buffer = noise
  f.type = 'bandpass'
  f.Q.value = q
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(to, t + dur)
  s.connect(f)
  f.connect(env(a, t, dur * 0.4, dur, volume))
  s.start(t, Math.random() * 0.4)
  s.stop(t + dur)
}

function thump(a: AudioContext, volume: number) {
  const t = a.currentTime
  const o = a.createOscillator()
  o.frequency.setValueAtTime(150, t)
  o.frequency.exponentialRampToValueAtTime(42, t + 0.22)
  o.connect(env(a, t, 0.005, 0.4, volume))
  o.start(t)
  o.stop(t + 0.45)
}

export function fx(on: boolean, kind: Fx) {
  const a = on ? audio() : null
  if (!a) return
  if (kind === 'tap') bell(a, 1400, 0, 0.05, 0.12)
  else if (kind === 'whoosh') hiss(a, 0, 0.45, 300, 4200, 0.12)
  else if (kind === 'reveal') {
    thump(a, 0.4)
    ;[523, 659, 784, 1047].forEach((f, i) => bell(a, f, 0.03 + i * 0.06, 0.1, 1.3))
    hiss(a, 0.05, 0.9, 6000, 9000, 0.05)
  } else if (kind === 'charge') {
    hiss(a, 0, 1.1, 200, 5000, 0.16, 2)
    ;[262, 330, 392, 523, 659, 784].forEach((f, i) => bell(a, f, i * 0.16, 0.05, 0.4))
  } else {
    thump(a, 0.55)
    hiss(a, 0, 0.6, 5000, 700, 0.2)
    ;[523, 784, 1047, 1319, 1568, 2093].forEach((f, i) => bell(a, f, 0.05 + i * 0.07, 0.11, 1.7))
  }
}

/** Kleiner Ton beim Hochzählen, `k` von 0 bis 1 hebt die Tonhöhe. */
export function fxTick(on: boolean, k: number) {
  const a = on ? audio() : null
  if (a) bell(a, 700 + k * 900, 0, 0.035, 0.09)
}
