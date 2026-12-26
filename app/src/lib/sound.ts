let ctx: AudioContext | null = null

/** Gemeinsamer Tonausgang. null, wenn das Gerät keinen hat. */
export function audio(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Kurze, im Gerät erzeugte Töne. Keine Audiodateien, funktioniert offline. */
const TUNES = {
  set: [660],
  rest: [880, 880],
  record: [523, 659, 784, 1047],
  level: [392, 523, 659, 784, 1047],
} as const

export function playSound(enabled: boolean, tune: keyof typeof TUNES): void {
  const c = enabled ? audio() : null
  if (!c) return
  TUNES[tune].forEach((freq, i) => {
    const at = c.currentTime + i * 0.11
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = 'triangle'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.18, at + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.22)
    osc.connect(gain).connect(c.destination)
    osc.start(at)
    osc.stop(at + 0.25)
  })
}
