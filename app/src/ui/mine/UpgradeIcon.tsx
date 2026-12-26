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

const PICS: Record<string, (t: Mat) => ReactNode> = {
  pick: (t) => (
    <g transform="rotate(42 32 32)">
      <rect x="28.300" y="12" width="7.400" height="48" rx="3" fill={f('wood-h')} stroke={OUT} strokeWidth="1.400" />
      <path d="M28.500 47l7-2.500M28.500 51l7-2.500M28.500 55l7-2.500" stroke="#3a1f0a" strokeWidth="1.800" />
      <path d="M0 27Q13 3 32 3t32 24Q49 14.500 32 14.500T0 27Z" fill={t.m} stroke={OUT} strokeWidth="1.600" strokeLinejoin="round" />
      <path d="M32 14.500Q49 14.500 64 27 55 11 44 6.500 38 10 32 14.500Z" fill={t.d} opacity=".45" />
      <path d="M5 20Q16 6 31 5.500" fill="none" stroke="#fff" strokeWidth="2.200" strokeLinecap="round" opacity=".85" />
      <path d="M24.500 2.500h15l1.500 5-2 9.500H25L23 7.500z" fill={t.m} stroke={OUT} strokeWidth="1.600" strokeLinejoin="round" />
      <path d="M26 4.500h11" stroke="#fff" strokeWidth="1.500" strokeLinecap="round" opacity=".8" />
      <circle cx="32" cy="10.500" r="2.600" fill={t.d} /><circle cx="31.300" cy="9.800" r="1" fill={t.l} />
    </g>
  ),
  cart: (t) => (
    <>
      <path d="M1 59h62" stroke="#8d95ad" strokeWidth="2.600" strokeLinecap="round" />
      <g stroke={OUT} strokeWidth="1" strokeLinejoin="round">
        <path d="M10 25l5-11 9-2 5 7-1 8z" fill={f('gold')} /><path d="M24 25l3-15 10-5 8 8-1 13z" fill={f('ice')} /><path d="M40 26l5-13 9 2 3 10z" fill={f('green')} />
        <path d="M27 10l10-5-3 9z" fill="#fff" stroke="none" opacity=".9" /><path d="M34 14l11-1-1 13-9 0z" fill="#1f6d9c" stroke="none" opacity=".35" /><path d="M15 14l9-2-6 8z" fill="#fffbd6" stroke="none" opacity=".9" /><path d="M45 13l9 2-7 4z" fill="#eafff2" stroke="none" opacity=".85" />
      </g>
      <path d="M5 24h54l-6.500 25h-41z" fill={t.m} stroke={OUT} strokeWidth="1.600" strokeLinejoin="round" />
      <path d="M9 29h46l-4.500 17h-37z" fill="none" stroke={t.l} strokeWidth="1" opacity=".45" />
      <path d="M21 27l3 20M32 27v20M43 27l-3 20" stroke={t.d} strokeWidth="2.600" opacity=".75" /><path d="M22.500 27l3 20M33.500 27v20M44.500 27l-3 20" stroke={t.l} strokeWidth=".8" opacity=".55" />
      <rect x="2" y="20.500" width="60" height="7" rx="3" fill={t.m} stroke={OUT} strokeWidth="1.500" />
      <path d="M5.500 22.700h42" stroke="#fff" strokeWidth="1.600" strokeLinecap="round" opacity=".8" />
      {[8, 21, 32, 43, 56].map((x) => <circle key={x} cx={x} cy="24.800" r="1" fill={t.d} />)}
      {[19, 45].map((x) => (
        <g key={x}><circle cx={x} cy="51.500" r="7.300" fill={f('dark')} stroke={OUT} strokeWidth="1.400" /><circle cx={x} cy="51.500" r="4.800" fill="none" stroke={f('steel')} strokeWidth="2.200" /><circle cx={x} cy="51.500" r="1.700" fill={t.l} /></g>
      ))}
    </>
  ),
  ofen: (t) => (
    <>
      <path d="M8 13l6-7h36l6 7v44H8z" fill={f('stone')} stroke={OUT} strokeWidth="1.600" strokeLinejoin="round" />
      <path d="M8 13l6-7h36l6 7z" fill="#c3cbe0" /><path d="M14 6h36l1.500 1.800h-39z" fill="#fff" opacity=".6" />
      <path d="M8 24h9M47 24h9M8 35h7M49 35h7M8 46h7M49 46h7M20 13v6M44 13v6M32 13v5" stroke="#242a40" strokeWidth="1.500" opacity=".7" />
      <rect x="17" y="18" width="30" height="5" rx="2" fill={t.m} stroke={OUT} strokeWidth="1.200" /><path d="M19 19.500h20" stroke="#fff" strokeWidth="1.100" strokeLinecap="round" opacity=".8" />
      <path d="M15 53V40a17 13 0 0 1 34 0v13z" fill={t.m} stroke={OUT} strokeWidth="1.500" /><path d="M19 53V41a13 10 0 0 1 26 0v12z" fill="#170a10" />
      <ellipse cx="32" cy="48" rx="15" ry="11" fill={f('heat')} />
      <g className="ic-flame"><path d="M22 53c-2.500-8 4-10 4-16 6 3 5 7 7.500 9 2-2 2.500-4 2-6.500 6 4 7.500 9 5.500 13.500z" fill={f('fire')} /><path d="M27.500 53c-1-5 3-6 3.500-9.500 4.500 3.500 6 6 4.500 9.500z" fill="#fffbd0" /></g>
      <path d="M19 47h26M25 42v11M32 40v13M39 42v11" stroke="#120a12" strokeWidth="1.600" opacity=".75" />
      <path d="M5 53h54v6H5z" fill={t.m} stroke={OUT} strokeWidth="1.400" strokeLinejoin="round" /><path d="M7 54.500h36" stroke="#fff" strokeWidth="1.100" strokeLinecap="round" opacity=".7" />
    </>
  ),
  bohrer: (t) => (
    <>
      <path d="M44 9h9q4 0 4 4v11" fill="none" stroke="#1a1f36" strokeWidth="5" strokeLinecap="round" /><path d="M44 8.500h9q3.500 0 3.500 4v11" fill="none" stroke={f('steel')} strokeWidth="2.600" strokeLinecap="round" />
      <rect x="15" y="3" width="31" height="19" rx="6" fill={f('red')} stroke={OUT} strokeWidth="1.600" /><path d="M20 6.200h19" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".75" />
      <rect x="20" y="11" width="13" height="6.500" rx="2" fill="#12182c" stroke={OUT} /><path d="M22 14.500h3l1.500-2 2 3.500 1-1.500h2" fill="none" stroke="#7dffb0" strokeWidth="1.100" /><circle cx="39.500" cy="14.200" r="3" fill={f('gold')} stroke={OUT} strokeWidth="1" />
      <rect x="10" y="9" width="6" height="8" rx="2" fill={f('steel')} stroke={OUT} strokeWidth="1.200" /><rect x="19" y="21" width="23" height="7" rx="2" fill={f('steel-h')} stroke={OUT} strokeWidth="1.400" />
      <path d="M22 24.500h1M27 24.500h1M33 24.500h1M38 24.500h1" stroke="#1b2136" strokeWidth="2" strokeLinecap="round" />
      <path d="M15.500 28h30L31 62h-1z" fill={t.h} stroke={OUT} strokeWidth="1.600" strokeLinejoin="round" />
      <g stroke={t.d} strokeWidth="2.600" strokeLinecap="round"><path d="M17 32.500l25-3.500M20 39.500l19.500-4M23 46.500l13.500-4M26 53l8-3" /></g>
      <g stroke={t.l} strokeWidth="1.100" strokeLinecap="round" opacity=".95"><path d="M17.500 34.500l24.500-3.500M20.500 41.500l18.500-4M23.500 48.200l12.500-3.800" /></g>
      <path d="M23 30l7 25" stroke="#fff" strokeWidth="1.500" opacity=".45" />
      <path d="M11 61q6-9 13-5 7-3 13 0 8-5 15 5z" fill={f('stone')} stroke={OUT} strokeWidth="1.300" strokeLinejoin="round" /><path d="M8 50l4-3 2 4-4 2zM49 47l4-1 1 4-4 1z" fill={f('stone')} stroke={OUT} strokeWidth=".9" />{spark(45, 53, 4, '#ffe27a')}
    </>
  ),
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
  tnt: (t) => (
    <>
      <path d="M33 17c0-8 7-5 8-12" fill="none" stroke={OUT} strokeWidth="4.600" strokeLinecap="round" /><path d="M33 17c0-8 7-5 8-12" fill="none" stroke="#dcc79c" strokeWidth="2.400" strokeLinecap="round" />
      <circle cx="42" cy="6" r="10" fill={f('heat')} /><g className="ic-flame">{spark(42, 6, 7.500, '#ffb52e')}{spark(42, 6, 4.200, '#fff')}</g>
      {[8, 20.5, 33, 45.5].map((x) => <g key={x}><rect x={x} y="15" width="11" height="46" rx="4" fill={f('red-h')} stroke={OUT} strokeWidth="1.400" /><ellipse cx={x + 5.500} cy="17.500" rx="4.200" ry="1.900" fill="#ffc9bc" /><circle cx={x + 5.500} cy="17.500" r="1" fill="#5c0a0c" /></g>)}
      <rect x="6" y="28" width="52" height="19" rx="2" fill={f('cream')} stroke={OUT} strokeWidth="1.500" /><path d="M8 30h48" stroke="#fff" strokeWidth="1.500" />
      <path d="M12 32.500h12v3.600h-4v7.900h-4v-7.900h-4zM26.500 32.500h3.700l3.800 5.700v-5.700h3.700V44H34l-3.800-5.700V44h-3.700zM40 32.500h12v3.600h-4v7.900h-4v-7.900h-4z" fill="#1d1522" />
      <rect x="5" y="22" width="54" height="5" rx="2" fill={t.m} stroke={OUT} strokeWidth="1.300" /><rect x="5" y="49" width="54" height="5" rx="2" fill={t.m} stroke={OUT} strokeWidth="1.300" /><path d="M8 23.500h30M8 50.500h30" stroke="#fff" strokeWidth="1.200" strokeLinecap="round" opacity=".75" />
    </>
  ),
  zauber: (t) => (
    <>
      <ellipse cx="32" cy="24" rx="28" ry="22" fill={f('aura')} />
      <path d="M7 40l8-6h34l8 6v21H7z" fill={f('obsidian')} stroke={OUT} strokeWidth="1.600" strokeLinejoin="round" /><path d="M7 40l8-6h34l8 6z" fill="#d13350" /><path d="M7 40h50v4H7z" fill="#8c1530" /><path d="M15 34h34l1.500 1.200h-37z" fill="#ffb3bf" />
      <path d="M12 48l5 3-2 6M50 47l-4 5 3 5" fill="none" stroke="#7d63c9" strokeWidth="1.100" opacity=".8" />
      <path d="M7 44h9v9l-9 4zM57 44h-9v9l9 4z" fill={t.m} stroke={OUT} strokeWidth="1.300" strokeLinejoin="round" /><path d="M8.500 45.500h5M50 45.500h4" stroke="#fff" strokeWidth="1.200" strokeLinecap="round" opacity=".8" />
      <path d="M32 44l6 6-6 7-6-7z" fill={t.m} stroke={OUT} strokeWidth="1.300" /><path d="M32 45.500l2.500 4.500-2.500 2z" fill="#fff" opacity=".75" />
      <g className="ic-float">
        <path d="M32 31Q22 23 6 27V10q16-4 26 4 10-8 26-4v17q-16-4-26 4z" fill={f('wood')} stroke={OUT} strokeWidth="1.500" strokeLinejoin="round" />
        <path d="M32 28Q22 20 9 23.500V7.500Q22 4 32 12z" fill={f('cream')} /><path d="M32 28q10-8 23-4.500v-16Q42 4 32 12z" fill="#fffaf0" /><path d="M32 12v16q-4-3.500-8-4.700V8.800Q28 9.500 32 12z" fill="#7a6a50" opacity=".3" />
        <path d="M13 11.500q7-1 14 2.500M13 15.500q7-1 14 2.500M13 19.500q6-1 11 1.500M51 11.500q-7-1-14 2.500M51 15.500q-7-1-14 2.500M51 19.500q-6-1-11 1.500" fill="none" stroke="#8b5cf6" strokeWidth="1.500" strokeLinecap="round" />
      </g>
      {spark(9, 32, 4, '#e6d4ff')}{spark(56, 31, 3, '#e6d4ff')}{spark(46, 3.500, 3, '#fff')}
    </>
  ),
  feuer: (t) => (
    <>
      <path d="M23 0h18l5 30H18z" fill={f('beam')} className="ic-glow" /><path d="M28.500 0h7l1.500 26H27z" fill="#fff" opacity=".85" />
      <path d="M3 61l5-9h48l5 9z" fill={t.m} stroke={OUT} strokeWidth="1.500" strokeLinejoin="round" /><path d="M9.500 53.500h36" stroke="#fff" strokeWidth="1.300" strokeLinecap="round" opacity=".8" /><path d="M20 53l-3 7M32 53v7M44 53l3 7" stroke={t.d} strokeWidth="1.500" opacity=".7" />
      <path d="M10 46h44v7H10z" fill={f('obsidian')} stroke={OUT} strokeWidth="1.400" /><path d="M12 47.500h32" stroke="#9f8bd6" strokeWidth="1.200" strokeLinecap="round" />
      <path d="M11 22l6-5h30l6 5v25H11z" fill="#8fe4ff" fillOpacity=".3" stroke="#d9f8ff" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="32" cy="34" r="16" fill="#aef5ff" opacity=".45" /><path d="M32 21.500l11 9-4 12-7 5-7-5-4-12z" fill={f('ice')} stroke={OUT} strokeWidth="1.300" strokeLinejoin="round" /><path d="M32 21.500l5 11-5 15-5-15z" fill="#fff" opacity=".9" /><path d="M37 32.500l6-2-4 12-7 5z" fill="#2c7fae" opacity=".5" />
      <path d="M15 25v17M18.500 22.500l7-3" stroke="#fff" strokeWidth="2.200" strokeLinecap="round" opacity=".85" />{spark(52, 12, 4)}{spark(11, 9, 3)}
    </>
  ),
  truhe: (t) => (
    <>
      <ellipse cx="32" cy="29" rx="31" ry="20" fill={f('aura')} />
      <path d="M8 31q0-24 24-24t24 24z" fill={f('obsidian')} stroke={OUT} strokeWidth="1.600" strokeLinejoin="round" /><path d="M13 26q2-15 18-15.500" fill="none" stroke="#9a86d6" strokeWidth="2" strokeLinecap="round" />
      <path d="M13 31l-1-9q4-13 9-14l-1 23zM51 31l1-9q-4-13-9-14l1 23z" fill={t.m} stroke={OUT} strokeWidth="1.200" />
      <path d="M8 31h48v5H8z" fill="#7dffd8" /><path d="M8 33h48" stroke="#fff" strokeWidth="1.500" opacity=".9" />
      <path d="M7 36h50v24q-25 3-50 0z" fill={f('obsidian')} stroke={OUT} strokeWidth="1.600" strokeLinejoin="round" /><path d="M12.500 36h8v25l-8-.5zM43.500 36h8v24.500l-8 .5z" fill={t.m} stroke={OUT} strokeWidth="1.200" /><path d="M14.500 38v20M45.500 38v20" stroke="#fff" strokeWidth="1.300" opacity=".6" />
      <circle cx="32" cy="37" r="9.500" fill={t.m} stroke={OUT} strokeWidth="1.500" /><circle cx="32" cy="37" r="6.300" fill={f('green')} stroke={OUT} strokeWidth="1.100" /><ellipse cx="32" cy="37" rx="1.800" ry="5" fill="#04251a" /><circle cx="30" cy="34.500" r="1.400" fill="#fff" />
      <path d="M25 51h14M28 55h8" stroke="#7a5fd0" strokeWidth="1.500" strokeLinecap="round" />
      <g className="ic-float">{spark(7, 14, 4, '#d9b8ff')}{spark(56, 10, 5, '#d9b8ff')}{spark(48, 2.800, 2.500, '#7dffd8')}</g>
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
  loch: (t) => (
    <>
      <circle cx="32" cy="32" r="31" fill={f('aura')} opacity=".6" />
      <g className="ic-spin"><path d="M32 3a29 29 0 0 1 28 21" fill="none" stroke={t.b} strokeWidth="2.600" strokeLinecap="round" opacity=".9" /><path d="M32 61A29 29 0 0 1 4 40" fill="none" stroke={t.l} strokeWidth="2.600" strokeLinecap="round" opacity=".8" /><path d="M56 41a25 25 0 0 1-13 13M8 24A25 25 0 0 1 21 10" fill="none" stroke="#b98cff" strokeWidth="1.600" strokeLinecap="round" /><circle cx="60" cy="25" r="2.400" fill={t.l} /><circle cx="4" cy="39" r="2" fill="#fff" /></g>
      <circle cx="32" cy="32" r="20" fill={f('hole')} />
      <g transform="rotate(-18 32 32)"><path d="M1 32a31 8.500 0 0 0 62 0q-8 4.500-31 4.500T1 32z" fill={f('disk')} /><path d="M8 34q24 7 48 0" fill="none" stroke="#fff" strokeWidth="1.500" strokeLinecap="round" opacity=".9" /><path d="M14 26a19 19 0 0 1 36 0" fill="none" stroke="#ffd9a0" strokeWidth="2.200" strokeLinecap="round" /></g>
      <g stroke={OUT} strokeWidth="1"><path d="M50 9l5-3 4 4-3 5-5-1z" fill={t.m} /><path d="M8 50l4-2 3 4-3 4-5-2z" fill={t.m} /><path d="M44 53l3-1 2 3-3 2z" fill={t.m} /></g>
      {spark(16, 7, 3)}{spark(57, 51, 3.500)}{spark(5, 21, 2.200)}
    </>
  ),
}

/** Bild eines Ausbaus im Material seiner Stufe. Braucht <UpgradeDefs /> einmal auf der Seite. */
export function UpgradeIcon({ id, level, size = 60 }: { id: string; level: number; size?: number }) {
  const i = materialIndex(level)
  const [l, b, d] = MATERIALS[i].colors
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="up-svg">
      {PICS[id]?.({ m: f(`m${i}`), h: f(`m${i}-h`), l, b, d })}
    </svg>
  )
}
