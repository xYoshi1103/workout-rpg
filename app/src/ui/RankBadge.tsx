import { useId } from 'react'

/** Bild, helle, mittlere und dunkle Farbe je Rang (Reihenfolge wie RANKS) */
const LOOK: [string, string, string, string][] = [
  ['erze/kohle', '#c8cee6', '#7d86aa', '#333a57'],
  ['erze/redstone', '#ff9a9a', '#e0393f', '#5a1018'],
  ['erze/diamant', '#c3fbff', '#31c9da', '#0d4f63'],
  ['erze/netherit', '#ffc28a', '#e0651f', '#4a1c0c'],
  ['erze/leerenkristall', '#d9c9ff', '#8d5cf0', '#2c1466'],
  ['werkzeuge/drache-5', '#ffc4ff', '#d646e0', '#4d0f66'],
  ['erze/mondquarz', '#d2e2ff', '#5f8df0', '#152c6b'],
  ['erze/schwarzlicht', '#ffeb9a', '#e5ab17', '#4d3300'],
  ['erze/sternchenerz', '#c2ffe8', '#1fd9a0', '#06503c'],
  ['erze/unendlichkeit', '#ffffff', '#ffd84d', '#7a3cd6'],
]

const point = (r: number, deg: number) => `${(100 + r * Math.cos((deg * Math.PI) / 180)).toFixed(1)},${(100 + r * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`
const polygon = (n: number, r: number, rot = -90) => Array.from({ length: n }, (_, i) => point(r, rot + (360 * i) / n)).join(' ')
const star = (n: number, outer: number, inner: number) => Array.from({ length: n * 2 }, (_, i) => point(i % 2 ? inner : outer, -90 + (180 * i) / n)).join(' ')

const SHIELD = 'M100 30L160 52V104C160 140 134 164 100 178C66 164 40 140 40 104V52Z'

/** Umriss: je höher der Rang, desto aufwendiger */
function outline(i: number): { d?: string; points?: string } {
  if (i === 0) return { d: 'M38 100a62 62 0 1 0 124 0a62 62 0 1 0-124 0Z' }
  if (i === 1) return { points: polygon(6, 68) }
  if (i === 2) return { points: polygon(4, 74) }
  if (i === 4) return { points: polygon(8, 68, -67.5) }
  if (i === 8) return { points: star(8, 78, 62) }
  if (i === 9) return { points: star(12, 80, 66) }
  return { d: SHIELD }
}

/** Rang-Abzeichen: ab Netherit leuchtet es, dann kommen Flügel, Krone und Strahlen dazu. */
export function RankBadge({ rank, size, className }: { rank: number; size: number; className?: string }) {
  const id = useId()
  const i = Math.max(0, Math.min(LOOK.length - 1, rank))
  const [image, hi, mid, lo] = LOOK[i]
  const shape = outline(i)
  const draw = (props: React.SVGProps<SVGPathElement & SVGPolygonElement>) => (shape.d ? <path d={shape.d} {...props} /> : <polygon points={shape.points} {...props} />)
  const feathers = i < 5 ? 0 : i === 5 ? 2 : i < 9 ? 3 : 4
  const wing = Array.from({ length: feathers }, (_, k) => {
    const y = 62 + k * 17
    const x = 6 + k * 9
    return <path key={k} d={`M58 ${y + 14}L${x} ${y - 16}Q${x + 22} ${y + 14} ${x + 14} ${y + 20}Q34 ${y + 30} 62 ${y + 30}Z`} fill={`url(#${id}g)`} stroke={`url(#${id}e)`} strokeWidth="2" strokeLinejoin="round" />
  })
  const pips = i === 0 ? 1 : Math.min(1 + Math.floor(i / 2), 5)

  return (
    <svg className={`rank-badge ${className ?? ''}`} viewBox="0 0 200 200" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={mid} /><stop offset="1" stopColor={lo} /></linearGradient>
        <linearGradient id={`${id}e`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={hi} /><stop offset="0.5" stopColor={mid} /><stop offset="1" stopColor={hi} /></linearGradient>
        <radialGradient id={`${id}r`}><stop offset="0" stopColor={mid} stopOpacity="0.75" /><stop offset="1" stopColor={mid} stopOpacity="0" /></radialGradient>
      </defs>
      {i >= 3 && <circle cx="100" cy="100" r={86 + i * 1.5} fill={`url(#${id}r)`} />}
      {i >= 8 && Array.from({ length: 12 }, (_, k) => <polygon key={k} points={`100,100 ${point(98, k * 30 - 4)} ${point(98, k * 30 + 4)}`} fill={hi} opacity="0.22" />)}
      {feathers > 0 && <>{wing}<g transform="translate(200 0) scale(-1 1)">{wing}</g></>}
      {draw({ fill: `url(#${id}g)`, stroke: `url(#${id}e)`, strokeWidth: 6 + i * 0.4, strokeLinejoin: 'round' })}
      <g transform="translate(100 102) scale(0.76) translate(-100 -102)">{draw({ fill: '#0b0d1a', fillOpacity: 0.55, stroke: hi, strokeOpacity: 0.55, strokeWidth: 2 })}</g>
      <image href={`${import.meta.env.BASE_URL}${image}.webp`} x="58" y="58" width="84" height="84" />
      {i >= 7 && <path d="M70 38L74 10L88 24L100 4L112 24L126 10L130 38Z" fill="#ffd84d" stroke="#fff3b0" strokeWidth="3" strokeLinejoin="round" />}
      {Array.from({ length: pips }, (_, k) => <path key={k} d={`M${100 + (k - (pips - 1) / 2) * 16} 172l6 8-6 8-6-8z`} fill={hi} stroke={lo} strokeWidth="2" />)}
    </svg>
  )
}
