import type { ReactNode } from 'react'
import { MATERIALS } from '../../config/mine'
import { materialIndex } from '../../game/mine'

/** Feste Farbverläufe, einmal je Seite. Jedes Bild verweist nur darauf, das spart hunderte Elemente. */
const FIXED: Record<string, [string, string, string]> = {
  wood: ['#e0a566', '#9c6533', '#4d2c12'],
  steel: ['#f2f6ff', '#98a3bb', '#3d465c'],
  stone: ['#aab3ca', '#69738f', '#2e3550'],
  dark: ['#4b5470', '#272d45', '#0d101d'],
  red: ['#ff9a86', '#e03a30', '#7a0f14'],
  gold: ['#fff4a8', '#ffc21c', '#a85a00'],
  violet: ['#d3b6ff', '#7a3df0', '#2a0f66'],
  green: ['#c4ffd9', '#1fcf68', '#04602c'],
  cream: ['#fffaf0', '#dcd0ba', '#8d7f69'],
  obsidian: ['#5a4a86', '#2c2150', '#0c0718'],
  skin: ['#f3c9a2', '#cf9a6d', '#855632'],
  ice: ['#ffffff', '#a9ecff', '#3a86b8'],
}

export function UpgradeDefs() {
  const grad = (id: string, c: readonly string[]) => (
    <g key={id}>
      <linearGradient id={`ug-${id}`} x1="0" y1="0" x2=".75" y2="1"><stop offset="0" stopColor={c[0]} /><stop offset=".45" stopColor={c[1]} /><stop offset="1" stopColor={c[2]} /></linearGradient>
      <linearGradient id={`ug-${id}-h`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={c[2]} /><stop offset=".3" stopColor={c[0]} /><stop offset=".6" stopColor={c[1]} /><stop offset="1" stopColor={c[2]} /></linearGradient>
    </g>
  )
  return (
    <svg className="ug-defs" width="0" height="0" aria-hidden="true">
      <defs>
        {Object.entries(FIXED).map(([k, c]) => grad(k, c))}
        {MATERIALS.map((m, i) => grad(`m${i}`, m.colors))}
        <radialGradient id="ug-fire" cx=".5" cy=".85" r=".9"><stop offset="0" stopColor="#fffbd0" /><stop offset=".35" stopColor="#ffc531" /><stop offset=".7" stopColor="#ff6a1f" /><stop offset="1" stopColor="#c4210c" /></radialGradient>
        <radialGradient id="ug-heat"><stop offset="0" stopColor="#ffb13d" stopOpacity=".95" /><stop offset="1" stopColor="#ff5a1f" stopOpacity="0" /></radialGradient>
        <radialGradient id="ug-aura"><stop offset="0" stopColor="#b98cff" stopOpacity=".9" /><stop offset="1" stopColor="#6a2bff" stopOpacity="0" /></radialGradient>
        <radialGradient id="ug-hole"><stop offset="0" stopColor="#000" /><stop offset=".72" stopColor="#05020d" /><stop offset=".86" stopColor="#ffd9a0" /><stop offset="1" stopColor="#ff7a2e" stopOpacity="0" /></radialGradient>
        <linearGradient id="ug-disk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ff5a1f" stopOpacity="0" /><stop offset=".25" stopColor="#ff9a3d" /><stop offset=".5" stopColor="#fff6d0" /><stop offset=".75" stopColor="#ff9a3d" /><stop offset="1" stopColor="#ff5a1f" stopOpacity="0" /></linearGradient>
        <linearGradient id="ug-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c8fbff" stopOpacity="0" /><stop offset=".5" stopColor="#9ff4ff" stopOpacity=".8" /><stop offset="1" stopColor="#fff" /></linearGradient>
      </defs>
    </svg>
  )
}

const f = (k: string) => `url(#ug-${k})`
const OUT = '#0b0813'
interface Mat { m: string; h: string; l: string; b: string; d: string }

const spark = (x: number, y: number, r: number, c = '#fff') => (
  <path d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`} fill={c} />
)

/** Noch gezeichnet statt als 3D-Bild */
const PICS: Record<string, (t: Mat) => ReactNode> = {
  haendler: (t) => (
    <>
      <path d="M8 62q0-19 14-21h20q14 2 14 21z" fill={f('wood')} stroke={OUT} strokeWidth="1.600" /><path d="M26 41h12l4 21H22z" fill={t.m} stroke={OUT} strokeWidth="1.300" /><path d="M28 43h3l-3 18h-4z" fill="#fff" opacity=".35" />
      <path d="M15 8q17-9 34 0v30q-4 7-17 7t-17-7z" fill={f('skin')} stroke={OUT} strokeWidth="1.600" /><path d="M49 8v30q-4 7-13 7V6q8 0 13 2z" fill="#6b3e1e" opacity=".22" />
      <path d="M11 15q21-6 42 0l-1.500-7Q47 1 32 1T12.500 8z" fill={t.m} stroke={OUT} strokeWidth="1.500" strokeLinejoin="round" /><path d="M16 7q7-4 16-4" fill="none" stroke="#fff" strokeWidth="1.800" strokeLinecap="round" opacity=".75" />
      <path d="M7 16q25-7 50 0-2 4.500-6 3.500-19-4-38 0-4 1-6-3.500z" fill={t.m} stroke={OUT} strokeWidth="1.400" />
      <path d="M18 23h28v3.200H18z" fill="#4a2a14" /><rect x="19" y="26" width="9" height="5.500" rx="1" fill="#fff" /><rect x="36" y="26" width="9" height="5.500" rx="1" fill="#fff" /><rect x="23.500" y="26" width="4.500" height="5.500" fill="#1f9d55" /><rect x="36" y="26" width="4.500" height="5.500" fill="#1f9d55" />
      <path d="M28 27h8l1.500 13q-5.500 3-11 0z" fill={f('skin')} stroke="#7a4a28" strokeWidth="1.200" /><path d="M30 29l-1 9" stroke="#fff" strokeWidth="1.400" strokeLinecap="round" opacity=".5" />
      <path d="M9 48l7-4 32 0 7 4v8q-23 6-46 0z" fill={f('wood')} stroke={OUT} strokeWidth="1.400" strokeLinejoin="round" /><path d="M12 48.500q20 4 40 0" fill="none" stroke="#f3c890" strokeWidth="1.200" opacity=".7" />
      <g className="ic-float"><path d="M32 41l7.500 6-2.500 9-5 4-5-4-2.500-9z" fill={f('green')} stroke={OUT} strokeWidth="1.300" strokeLinejoin="round" /><path d="M32 41l3.500 7-3.500 12-3.500-12z" fill="#d6ffe6" opacity=".65" /></g>{spark(43, 43, 3.500)}
    </>
  ),
  golem: (t) => (
    <>
      <rect x="4" y="22" width="12" height="33" rx="4" fill={f('cream')} stroke={OUT} strokeWidth="1.500" /><rect x="48" y="22" width="12" height="33" rx="4" fill={f('cream')} stroke={OUT} strokeWidth="1.500" /><path d="M58 24v29h-5V24z" fill="#53483a" opacity=".35" />
      <rect x="19" y="43" width="11" height="19" rx="2.500" fill={f('cream')} stroke={OUT} strokeWidth="1.500" /><rect x="34" y="43" width="11" height="19" rx="2.500" fill={f('cream')} stroke={OUT} strokeWidth="1.500" />
      <path d="M13 22q19-5 38 0l-4 24H17z" fill={f('cream')} stroke={OUT} strokeWidth="1.600" strokeLinejoin="round" />
      <path d="M17 24q15-3.500 30 0l-2 13q-13 4-26 0z" fill={t.m} stroke={OUT} strokeWidth="1.400" /><path d="M20 26q9-2 18-1" fill="none" stroke="#fff" strokeWidth="1.800" strokeLinecap="round" opacity=".8" />
      <path d="M32 27l4.500 4.500-4.500 5-4.500-5z" fill="#ff5147" stroke={OUT} strokeWidth="1.200" /><path d="M32 28.500l2 3-2 1z" fill="#fff" opacity=".8" />
      <rect x="20" y="2" width="24" height="20" rx="4.500" fill={f('cream')} stroke={OUT} strokeWidth="1.600" /><path d="M23.500 4.500h14" stroke="#fff" strokeWidth="1.800" strokeLinecap="round" />
      <path d="M22 9h20v3H22z" fill="#6f6250" /><rect x="24" y="10" width="5" height="4.500" rx="1" fill="#ff3d33" /><rect x="35" y="10" width="5" height="4.500" rx="1" fill="#ff3d33" /><path d="M25 11h2M36 11h2" stroke="#ffd9d2" strokeWidth="1.200" /><path d="M29.800 11h4.400l1 9q-3.200 2-6.400 0z" fill={f('cream')} stroke="#7d6f5a" strokeWidth="1" />
      <path d="M46 23q3 7 0 12t1 9M19 42q-3 6 1 10" fill="none" stroke="#3d9a46" strokeWidth="2.200" strokeLinecap="round" /><circle cx="47" cy="30" r="2" fill="#ff7bac" /><circle cx="19" cy="48" r="1.700" fill="#ffd84d" />
      <rect x="3.500" y="45" width="13" height="8" rx="2.500" fill={t.m} stroke={OUT} strokeWidth="1.300" /><rect x="47.500" y="45" width="13" height="8" rx="2.500" fill={t.m} stroke={OUT} strokeWidth="1.300" /><path d="M6 47h6M50 47h6" stroke="#fff" strokeWidth="1.300" strokeLinecap="round" opacity=".75" />
    </>
  ),
  drache: (t) => (
    <>
      <ellipse cx="34" cy="32" rx="30" ry="26" fill={f('aura')} opacity=".7" />
      <path d="M41 14L62 2l-4 13 6 3-9 8 6 7-13 3z" fill={f('obsidian')} stroke={OUT} strokeWidth="1.500" strokeLinejoin="round" /><path d="M44 17L60 5M47 24l14-6M48 31l10 2" stroke="#8d6be0" strokeWidth="1.300" />
      <path d="M27 14L24 1l9 9zM40 13l3-12 5 12z" fill={t.m} stroke={OUT} strokeWidth="1.400" strokeLinejoin="round" />
      <path d="M50 62q8-20-1-37-6-13-21-13-9 0-13 9L3 28q-3 4 1 8l13 3 9 3q-3 10-9 20z" fill={f('obsidian')} stroke={OUT} strokeWidth="1.700" strokeLinejoin="round" />
      <path d="M17 20q9-8 21-3 8 4 11 14" fill="none" stroke="#8a75c8" strokeWidth="2.400" strokeLinecap="round" /><path d="M48 25l8 1-6 5zM51 35l8 2-7 4zM52 46l8 3-8 4z" fill={t.m} stroke={OUT} strokeWidth="1.200" strokeLinejoin="round" />
      <path d="M18 27l13-3-4 7q-6 2-9-4z" fill="#ff5df0" stroke={OUT} strokeWidth="1.200" /><path d="M24 25.500l2 4.500" stroke="#fff" strokeWidth="1.700" /><circle cx="7" cy="30" r="1.400" fill="#000" /><path d="M16 21l14-3 2 3-14 4z" fill="#120b22" />
      <path d="M4 36l13 3 9 3-3 5-14-3z" fill="#120b22" /><path d="M7 37l1.500 4 2-3.300 1.800 4 2-3.200 1.800 4 2.200-3" fill="#fff" />
      <path d="M31 45q9-4 17-1M29 52q10-4 19-1M26 59q11-4 21-1" fill="none" stroke={t.b} strokeWidth="2.200" strokeLinecap="round" />
      <g className="ic-flame"><path d="M12 44q-4 6-10 7 3 1 5 0-1 6-5 9 9 0 15-8 1-5-1-7z" fill={f('fire')} /></g>
    </>
  ),
}

/** Bild eines Ausbaus im Material seiner Stufe: fertig gerechnetes 3D-Bild (public/werkzeuge), sonst gezeichnet mit <UpgradeDefs />. */
export function UpgradeIcon({ id, level, size = 60 }: { id: string; level: number; size?: number }) {
  const i = materialIndex(level)
  const drawn = PICS[id]
  if (!drawn) return <img src={`${import.meta.env.BASE_URL}werkzeuge/${id}-${i}.webp`} width={size} height={size} alt="" draggable={false} className="up-svg" />
  const [l, b, d] = MATERIALS[i].colors
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="up-svg">
      {drawn({ m: f(`m${i}`), h: f(`m${i}-h`), l, b, d })}
    </svg>
  )
}
