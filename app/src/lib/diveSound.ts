import { audio } from './sound'

/** Selbst erzeugter Ton der Tiefenbohrung: Bohrer, Marken, Herzschlag, Einsturz, Gewinn. */
export function diveSound(on: boolean) {
  const ac = on ? audio() : null
  if (!ac) return null
  const out = ac.createDynamicsCompressor()
  out.connect(ac.destination)
  const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

  const tone = (freq: number, when: number, len: number, type: OscillatorType = 'sine', vol = 0.2, to?: number) => {
    const o = ac.createOscillator(), v = ac.createGain(), t0 = ac.currentTime + when
    o.type = type
    o.frequency.setValueAtTime(freq, t0)
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + len)
    v.gain.setValueAtTime(0.001, t0)
    v.gain.exponentialRampToValueAtTime(vol, t0 + 0.012)
    v.gain.exponentialRampToValueAtTime(0.001, t0 + len)
    o.connect(v).connect(out)
    o.start(t0)
    o.stop(t0 + len + 0.05)
  }
  const hiss = (when: number, len: number, freq: number, vol: number, type: BiquadFilterType = 'lowpass', q = 1, to?: number) => {
    const n = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(), t0 = ac.currentTime + when
    n.buffer = noise
    f.type = type
    f.Q.value = q
    f.frequency.setValueAtTime(freq, t0)
    if (to) f.frequency.exponentialRampToValueAtTime(to, t0 + len)
    v.gain.setValueAtTime(vol, t0)
    v.gain.exponentialRampToValueAtTime(0.001, t0 + len)
    n.connect(f).connect(v).connect(out)
    n.start(t0, Math.random())
    n.stop(t0 + len)
  }

  // Motor (zwei verstimmte Stimmen), Grollen und mahlendes Gestein im Takt des Bohrkopfs
  const vol = ac.createGain()
  vol.gain.setValueAtTime(0.001, ac.currentTime)
  vol.gain.exponentialRampToValueAtTime(0.9, ac.currentTime + 0.35)
  vol.connect(out)
  const sources: AudioScheduledSourceNode[] = []
  const part = (node: AudioScheduledSourceNode, filter: AudioNode, gain: number) => {
    const v = ac.createGain()
    v.gain.value = gain
    node.connect(filter).connect(v).connect(vol)
    node.start()
    sources.push(node)
    return v
  }
  const filter = (type: BiquadFilterType, hz: number) => { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = hz; return f }
  const osc = (type: OscillatorType, hz: number) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = hz; return o }
  const loop = () => { const n = ac.createBufferSource(); n.buffer = noise; n.loop = true; return n }
  const m1 = osc('sawtooth', 48), m2 = osc('square', 72.6), motor = filter('lowpass', 360), band = filter('bandpass', 900)
  band.Q.value = 2.5
  part(m1, motor, 0.09)
  part(m2, filter('lowpass', 520), 0.035)
  part(loop(), filter('lowpass', 150), 0.55)
  const grit = part(loop(), band, 0.16)
  const lfo = osc('square', 11), swing = ac.createGain()
  swing.gain.value = 0.11
  lfo.connect(swing).connect(grit.gain)
  lfo.start()
  sources.push(lfo)

  let step = 0, beat = 0, creak = 0, running = true
  const stop = (fade: number) => {
    if (!running) return
    running = false
    vol.gain.setTargetAtTime(0.001, ac.currentTime, fade)
    for (const s of sources) s.stop(ac.currentTime + fade * 6)
  }
  const marks = [1.25, 1.5, 2, 3, 4, 5, 7, 10, 20, 50]
  const notes = [0, 2, 4, 7, 9, 12, 14, 16, 19, 24]

  return {
    stop: () => stop(0.02),
    tune(mult: number, now: number) {
      const k = ac.currentTime, m = Math.min(mult, 9)
      m1.frequency.setTargetAtTime(48 + m * 26, k, 0.1)
      m2.frequency.setTargetAtTime((48 + m * 26) * 1.51, k, 0.1)
      motor.frequency.setTargetAtTime(260 + m * 190, k, 0.1)
      band.frequency.setTargetAtTime(700 + m * 520, k, 0.1)
      lfo.frequency.setTargetAtTime(8 + m * 6, k, 0.1)
      if (mult >= marks[step]) {
        const f = 523 * Math.pow(2, notes[step] / 12)
        tone(f, 0, 0.45, 'triangle', 0.22)
        tone(f * 2, 0.02, 0.35, 'sine', 0.1)
        step++
      }
      if (mult > 1.9 && now > beat) {
        tone(70, 0, 0.16, 'sine', 0.6, 40)
        tone(62, 0.17, 0.18, 'sine', 0.45, 36)
        beat = now + Math.max(360, 1100 - m * 190)
      }
      // Knarzen kommt zufällig und verrät nicht, wann es einstürzt
      if (mult > 1.4 && now > creak) {
        tone(140 + Math.random() * 90, 0, 0.3, 'sawtooth', 0.05, 80)
        hiss(0, 0.12, 2400, 0.08, 'bandpass', 6)
        creak = now + 700 + Math.random() * 1800
      }
    },
    crash() {
      stop(0.01)
      hiss(0, 0.09, 3000, 0.9, 'highpass')
      tone(120, 0, 0.9, 'sine', 0.9, 28)
      hiss(0, 1.7, 900, 1, 'lowpass', 1, 90)
      for (let i = 0; i < 9; i++) {
        const w = 0.12 + i * 0.12 + Math.random() * 0.08
        tone(90 + Math.random() * 60, w, 0.18, 'sine', 0.35, 40)
        hiss(w, 0.14, 500 + Math.random() * 900, 0.35, 'bandpass', 2)
      }
    },
    win() {
      stop(0.12)
      tone(220, 0, 0.5, 'sawtooth', 0.08, 880)
      ;[523, 659, 784, 1047].forEach((f, i) => { tone(f, 0.12 + i * 0.09, 0.5, 'triangle', 0.2); tone(f * 2, 0.12 + i * 0.09, 0.3, 'sine', 0.07) })
      ;[523, 784, 1047, 1319].forEach((f) => tone(f, 0.55, 1.1, 'triangle', 0.09))
      for (let i = 0; i < 26; i++) {
        const w = 0.3 + i * 0.045 + Math.random() * 0.03, f = 2100 + Math.random() * 1700
        tone(f, w, 0.09, 'sine', 0.07)
        tone(f * 1.34, w + 0.015, 0.12, 'sine', 0.05)
      }
    },
  }
}
