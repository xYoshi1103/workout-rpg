import { motion } from 'framer-motion'
import { useId } from 'react'
import type { ChestTier } from '../../config/engagement'

export const CHEST_COLOR: Record<ChestTier, { glow: string; body: [string, string, string]; band: [string, string]; gem: string }> = {
  wood: { glow: '#ff9d52', body: ['#d79a5b', '#a4672f', '#5c3414'], band: ['#aab5ca', '#4a5367'], gem: '#dfe6f7' },
  silver: { glow: '#6fe3ff', body: ['#f4f8ff', '#b3c0da', '#65718e'], band: ['#5d86d6', '#22386b'], gem: '#5ff5ff' },
  gold: { glow: '#ffd84d', body: ['#fff0a0', '#f4b51f', '#935704'], band: ['#d23a3f', '#5e0c18'], gem: '#ff5d8f' },
}

/** Gezeichnete Kiste mit Brettern, Beschlägen und Schloss. `open` klappt den Deckel nach hinten. */
export function ChestArt({ tier, open, size = 132, glow }: { tier: ChestTier; open: boolean; size?: number; /** Farbe des Lichts aus dem Inneren */ glow?: string }) {
  const u = useId()
  const c = CHEST_COLOR[tier]
  const light = glow ?? c.glow
  const bands = [30, 116]
  return (
    <svg width={size} height={size * 0.88} viewBox="0 0 160 140" aria-hidden="true" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={`${u}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.body[0]} /><stop offset=".45" stopColor={c.body[1]} /><stop offset="1" stopColor={c.body[2]} /></linearGradient>
        <linearGradient id={`${u}m`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c.band[0]} /><stop offset="1" stopColor={c.band[1]} /></linearGradient>
        <linearGradient id={`${u}i`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={light} stopOpacity=".2" /><stop offset="1" stopColor="#fff" /></linearGradient>
        <radialGradient id={`${u}g`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#fff" /><stop offset=".4" stopColor={c.gem} /><stop offset="1" stopColor={c.band[1]} /></radialGradient>
      </defs>
      <ellipse cx="80" cy="131" rx="68" ry="7" fill="#000" opacity=".45" />
      {open && <><path d="M18 74V44q62-14 124 0v30z" fill="#0b0710" /><path d="M20 74V52q60-12 120 0v22z" fill={`url(#${u}i)`} /></>}
      <motion.g
        initial={false}
        animate={open ? { y: -32, scaleY: 0.5 } : { y: 0, scaleY: 1 }}
        style={{ transformBox: 'view-box', transformOrigin: '80px 74px' }}
        transition={{ type: 'spring', stiffness: 260, damping: 13 }}
      >
        <path d="M14 74V48a32 32 0 0 1 32-32h68a32 32 0 0 1 32 32v26z" fill={`url(#${u}b)`} stroke="#120a08" strokeWidth="3" strokeLinejoin="round" />
        <path d="M19 38h122M15 55h130" stroke={c.body[2]} strokeWidth="1.800" opacity=".75" />
        <path d="M22 40a27 27 0 0 1 25-19h66" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".5" />
        {bands.map((x) => <rect key={x} x={x} y="16" width="14" height="58" fill={`url(#${u}m)`} stroke="#120a08" strokeWidth="2" />)}
        {bands.map((x) => [27, 46, 64].map((y) => <circle key={`${x}${y}`} cx={x + 7} cy={y} r="2.400" fill={c.band[0]} stroke="#120a08" strokeWidth=".8" />))}
        <rect x="12" y="66" width="136" height="9" rx="2" fill={`url(#${u}m)`} stroke="#120a08" strokeWidth="2" />
      </motion.g>
      <rect x="14" y="74" width="132" height="55" rx="7" fill={`url(#${u}b)`} stroke="#120a08" strokeWidth="3" />
      <path d="M16 92h128M16 110h128" stroke={c.body[2]} strokeWidth="1.800" opacity=".8" />
      <path d="M52 81h20M88 99h22M50 118h16" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".3" />
      {bands.map((x) => <rect key={x} x={x} y="75" width="14" height="53" fill={`url(#${u}m)`} stroke="#120a08" strokeWidth="2" />)}
      {bands.map((x) => [84, 102, 119].map((y) => <circle key={`${x}${y}`} cx={x + 7} cy={y} r="2.400" fill={c.band[0]} stroke="#120a08" strokeWidth=".8" />))}
      <rect x="12" y="74" width="136" height="7" rx="2" fill={`url(#${u}m)`} stroke="#120a08" strokeWidth="2" />
      <path d="M64 68h32v22q0 12-16 17-16-5-16-17z" fill={`url(#${u}m)`} stroke="#120a08" strokeWidth="2.500" strokeLinejoin="round" />
      <circle cx="80" cy="85" r="8.500" fill={`url(#${u}g)`} stroke="#120a08" strokeWidth="2" />
    </svg>
  )
}
