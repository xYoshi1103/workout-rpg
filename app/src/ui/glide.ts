/** Die Figur gleitet von einer Seite zur nächsten: alte Lage merken, neue Seite startet von dort. */
let from: { x: number; y: number; w: number; at: number } | null = null
/** Danach gehört der Wechsel nicht mehr zusammen */
const FRESH_MS = 1200

/** Beinbilder sitzen schmaler in ihrem Rahmen, darum zählt das Bild selbst */
const picOf = (el: Element) => (el.querySelector('canvas') ?? el).getBoundingClientRect()

export function leaveFigure(el: Element | null): void {
  const r = el && picOf(el)
  from = r?.width ? { x: r.left, y: r.top, w: r.width, at: performance.now() } : null
}

/** true, wenn die Figur gerade von einer anderen Seite kommt */
export const isArriving = (): boolean => !!from && performance.now() - from.at < FRESH_MS

/** Bewegt den Rahmen `el` so, dass sein Bild an der alten Stelle beginnt. */
export function arriveFigure(el: HTMLElement | null, reduce: boolean): void {
  const start = isArriving() ? from : null
  from = null
  if (!el || !start || reduce) return
  const box = el.getBoundingClientRect(), pic = picOf(el)
  if (!pic.width) return
  const k = start.w / pic.width
  const x = start.x - box.left - k * (pic.left - box.left), y = start.y - box.top - k * (pic.top - box.top)
  el.animate(
    [{ transformOrigin: '0 0', transform: `translate(${x}px, ${y}px) scale(${k})` }, { transformOrigin: '0 0', transform: 'none' }],
    { duration: 720, easing: 'cubic-bezier(0.3, 0, 0.08, 1)' },
  )
}
