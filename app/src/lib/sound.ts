let ctx: AudioContext | null = null

/** Kurze, im Gerät erzeugte Töne. Keine Audiodateien, funktioniert offline. */
const TUNES = {
  set: [660],
  rest: [880, 880],
  record: [523, 659, 784, 1047],
  level: [392, 523, 659, 784, 1047],
} as const

export function playSound(enabled: boolean, tune: keyof typeof TUNES): void {
  if (!enabled || typeof AudioContext === 'undefined') return
  ctx ??= new AudioContext()
  void ctx.resume()
  const c = ctx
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
