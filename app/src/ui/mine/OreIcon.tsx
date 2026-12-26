import { useId } from 'react'
import { ORE_BY_ID, type OreShape } from '../../config/mine'

type Tone = 0 | 1 | 2 | 'hl' | 'm'
type Facet = [Tone, string]

/** Facetten je Form (Raster 64 × 64). 0 = hell, 1 = Grundton, 2 = dunkel, hl = Glanzkante, m = halbdunkel. */
const NUGGET: Facet[] = [
  [1, '14,34 22,17 38,12 52,22 55,40 44,53 24,54 12,46'],
  [0, '14,34 22,17 32,28 24,38'], [0, '22,17 38,12 41,24 32,28'], ['m', '38,12 52,22 41,24'],
  [1, '32,28 41,24 47,37 34,42 24,38'], [2, '41,24 52,22 55,40 47,37'], [2, '47,37 55,40 44,53 34,42'],
  ['m', '24,38 34,42 24,54 12,46 14,34'], [2, '34,42 44,53 24,54'], ['hl', '22,17 38,12 36,15.500 24,19.500'],
]
const LUMP: Facet[] = [
  [1, '10,38 17,20 33,11 50,18 56,36 47,52 26,56 13,50'],
  [0, '17,20 33,11 30,24 21,31'], ['m', '33,11 50,18 43,28 30,24'], [2, '50,18 56,36 45,40 43,28'],
  [1, '21,31 30,24 43,28 45,40 32,45'], ['m', '10,38 17,20 21,31 32,45 13,50'], [2, '32,45 45,40 47,52 26,56'], [2, '13,50 32,45 26,56'],
  [2, '45,40 56,36 47,52'], ['hl', '17,20 33,11 32,14.500 19,22.500'], ['hl', '21,31 30,24 30.500,26 23,31.800'],
]
const GEM: Facet[] = [
  [1, '18,13 46,13 57,27 32,56 7,27'],
  [0, '18,13 32,13 24,27 7,27'], ['hl', '18,13 32,13 27,19 15,20'], ['m', '32,13 46,13 40,27 24,27'], [0, '32,13 40,27 24,27'],
  [1, '46,13 57,27 40,27'], [1, '7,27 24,27 32,56'], [0, '24,27 32,27 32,56'], ['m', '32,27 40,27 32,56'], [2, '40,27 57,27 32,56'],
]
const SHARD: Facet[] = [
  [0, '12,54 9,34 15,24 19,34 20,54'], [2, '15,24 21,32 25,54 18,54 17,34'],
  [0, '22,56 21,20 31,6 32,20 33,56'], [2, '31,6 41,19 42,56 32,56 32,20'], ['hl', '24,50 23.500,21 28,14 27,24 27.500,50'],
  [1, '40,55 43,36 50,26 49,38 48,55'], [2, '50,26 56,36 54,55 47,55 49,38'],
]
const SCRAP: Facet[] = [
  [0, '8,34 38,22 56,28 26,41'], [1, '8,34 26,41 28,53 5,45'], [2, '26,41 56,28 60,39 28,53'],
  ['m', '16,34.500 38,25.700 48,29 26,37.900'], ['hl', '8,34 38,22 39.500,22.500 10.500,34.900'],
  [0, '20,20 38,13 48,16.500 30,24'], [1, '20,20 30,24 31,31 18,26'], [2, '30,24 48,16.500 50.500,23 31,31'],
]
function star(): Facet[] {
  const p = (k: number, r: number) => {
    const a = (Math.PI * k) / 5 - Math.PI / 2
    return `${(32 + r * Math.cos(a)).toFixed(1)},${(34 + r * Math.sin(a)).toFixed(1)}`
  }
  const f: Facet[] = []
  const left: Tone[] = [0, 1, 'm', 0, 0]
  const right: Tone[] = ['m', 2, 2, 1, 'm']
  for (let i = 0; i < 5; i++) {
    f.push([left[i], `32,34 ${p(i * 2 - 1, 12.5)} ${p(i * 2, 28)}`], [right[i], `32,34 ${p(i * 2, 28)} ${p(i * 2 + 1, 12.5)}`])
  }
  f.push(['hl', '32,6 33,17 32,34 31,17'])
  return f
}
const cube = (x: number, y: number, s: number): Facet[] => [
  [0, `${x},${y - s} ${x + s},${y - s / 2} ${x},${y} ${x - s},${y - s / 2}`],
  [1, `${x - s},${y - s / 2} ${x},${y} ${x},${y + s} ${x - s},${y + s / 2}`],
  [2, `${x + s},${y - s / 2} ${x},${y} ${x},${y + s} ${x + s},${y + s / 2}`],
  ['hl', `${x},${y - s} ${x + s * 0.3},${y - s * 0.85} ${x - s * 0.7},${y - s * 0.35} ${x - s},${y - s / 2}`],
]
const DUST: Facet[] = [...cube(32, 19, 9), ...cube(18, 33, 10), ...cube(46, 34, 10), ...cube(32, 44, 12)]

/** Barren und Block aus dem Schmelzofen */
const INGOT: Facet[] = [
  [0, '16,24 40,15 55,22 31,32'], [1, '16,24 31,32 29,53 6,42'], [2, '31,32 55,22 60,40 29,53'],
  ['m', '20,24.500 40,17 50,21.500 30,29.500'], ['hl', '16,24 40,15 42,16 19,25.300'], ['hl', '31,32 32.500,31.400 31,50 29.500,51'],
]
const BLOCK: Facet[] = [
  ...cube(32, 32, 25),
  ['m', '32,11 48,19 32,27 16,19'], [0, '32,14 42,19 32,24 22,19'],
  ['m', '11,26 28,34.500 28,50 11,41.500'], [0, '14.500,31 24.500,36 24.500,44.500 14.500,39.500'],
  [1, '53,26 36,34.500 36,50 53,41.500'], ['m', '49.500,31 39.500,36 39.500,44.500 49.500,39.500'],
]

const SHAPES: Record<Exclude<OreShape, 'orb'>, Facet[]> = { nugget: NUGGET, lump: LUMP, gem: GEM, shard: SHARD, scrap: SCRAP, star: star(), dust: DUST }

/** Funkeln: vierzackiger Stern */
const spark = (x: number, y: number, r: number) =>
  `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`

/** Gezeichnetes Erz mit Facetten, Glanz und eigenem Leuchten. */
export function OreIcon({ id, size = 40, glow = true, smelted = false }: { id: string; size?: number; glow?: boolean; /** Als Barren oder Block zeigen */ smelted?: boolean }) {
  const u = useId()
  const ore = ORE_BY_ID[id]
  if (!ore) return null
  const [light, base, dark, shine] = ore.colors
  const facets = smelted && ore.product ? (ore.product.endsWith('barren') ? INGOT : BLOCK) : ore.shape === 'orb' ? null : SHAPES[ore.shape]
  const fill = (t: Tone) => (t === 'hl' ? '#ffffff' : `url(#${u}${t})`)
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="ore-icon">
      <defs>
        <radialGradient id={`${u}g`}><stop offset="0" stopColor={shine} stopOpacity=".6" /><stop offset="1" stopColor={shine} stopOpacity="0" /></radialGradient>
        <linearGradient id={`${u}0`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={light} /><stop offset="1" stopColor={base} /></linearGradient>
        <linearGradient id={`${u}1`} x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stopColor={base} /><stop offset="1" stopColor={base} stopOpacity=".88" /></linearGradient>
        <linearGradient id={`${u}m`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={base} /><stop offset="1" stopColor={dark} /></linearGradient>
        <linearGradient id={`${u}2`} x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stopColor={dark} stopOpacity=".92" /><stop offset="1" stopColor={dark} /></linearGradient>
        <radialGradient id={`${u}o`} cx=".36" cy=".3" r=".75"><stop offset="0" stopColor={light} /><stop offset=".42" stopColor={base} /><stop offset="1" stopColor={dark} /></radialGradient>
      </defs>
      {glow && <circle cx="32" cy="34" r="32" fill={`url(#${u}g)`} />}
      <ellipse cx="32" cy="57.500" rx="19" ry="3.500" fill="#000" opacity=".38" />
      {!facets ? (
        <>
          <circle cx="32" cy="32" r="21" fill={`url(#${u}o)`} />
          <path d="M18 24q9 5 8 14t9 13M37 13q-3 9 6 13t8 12M26 38q9-4 17 2" fill="none" stroke={light} strokeWidth="2" strokeLinecap="round" opacity=".85" />
          <ellipse cx="32" cy="33" rx="29" ry="8.500" fill="none" stroke={shine} strokeWidth="2.200" transform="rotate(-18 32 33)" strokeDasharray="72 58" strokeDashoffset="-3" />
          <ellipse cx="25" cy="21" rx="6.500" ry="4" fill="#fff" opacity=".65" transform="rotate(-32 25 21)" />
        </>
      ) : (
        <g strokeLinejoin="round">
          {facets.map(([t, pts], i) => (
            <polygon key={i} points={pts} fill={fill(t)} opacity={t === 'hl' ? 0.6 : 1} stroke={t === 'hl' ? 'none' : fill(t)} strokeWidth=".5" />
          ))}
        </g>
      )}
      <path d={spark(47, 15, 7)} fill="#fff" opacity=".95" />
      <path d={spark(16, 47, 3.6)} fill="#fff" opacity=".7" />
    </svg>
  )
}
