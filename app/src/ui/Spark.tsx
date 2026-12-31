/** Kleine Kurve ohne Beschriftung, höchstens die letzten zwölf Werte */
export function Spark({ points, color = 'var(--lime)' }: { points: number[]; color?: string }) {
  const list = points.slice(-12)
  const lo = Math.min(...list), hi = Math.max(...list)
  const at = list.map((v, k) => [list.length > 1 ? (k / (list.length - 1)) * 88 + 4 : 48, hi > lo ? 30 - ((v - lo) / (hi - lo)) * 26 : 17])
  const end = at[at.length - 1]
  return (
    <svg className="spark" viewBox="0 0 96 34" aria-hidden="true">
      <polyline points={at.map((p) => p.join(' ')).join(' ')} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={end[0]} cy={end[1]} r="4" fill={color} />
    </svg>
  )
}
