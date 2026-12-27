let ctx: AudioContext | null = null

/** Gemeinsamer Tonausgang. null, wenn das Gerät keinen hat. */
export function audio(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}
