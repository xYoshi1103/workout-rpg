import { useId } from 'react'
import type { Track } from '../../config/mine'
import { trackMaterial } from '../../game/mine'

/** Goldmünze mit Rand, Prägung und Glanz */
export function CoinIcon({ size = 24 }: { size?: number }) {
  const u = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="coin-icon">
      <defs>
        <linearGradient id={`${u}r`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff3a6" /><stop offset=".45" stopColor="#ffc21c" /><stop offset="1" stopColor="#a85a00" /></linearGradient>
        <radialGradient id={`${u}f`} cx=".35" cy=".28" r=".85"><stop offset="0" stopColor="#ffe873" /><stop offset=".55" stopColor="#ffb70f" /><stop offset="1" stopColor="#d07a00" /></radialGradient>
      </defs>
      <circle cx="24" cy="25.500" r="21" fill="#7a3f00" />
      <circle cx="24" cy="23.500" r="21" fill={`url(#${u}r)`} />
      <circle cx="24" cy="23.500" r="16.500" fill={`url(#${u}f)`} stroke="#b86a00" strokeWidth="1.200" />
      <g fill="none" strokeLinecap="round" strokeWidth="3.600">
        <path d="M14.500 21.500Q24 11.500 33.500 21.500M24 16.500V33" stroke="#9a5200" transform="translate(.8 1.200)" />
        <path d="M14.500 21.500Q24 11.500 33.500 21.500M24 16.500V33" stroke="#fff0a0" />
      </g>
      <path d="M9 17A17 17 0 0 1 21 7" fill="none" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" opacity=".85" />
    </svg>
  )
}

/** hell, Grundton, dunkel je Material */
const MATERIAL: Record<Track, Array<[string, string, string]>> = {
  pick: [
    ['#e0ab6c', '#a86f38', '#5e3816'], ['#ccd2e0', '#8b92a6', '#474d60'], ['#ffffff', '#d5dbe8', '#7e879c'],
    ['#fff6b0', '#ffc928', '#a35f00'], ['#dcffff', '#3fe0e4', '#0c7486'], ['#a08a92', '#564a55', '#211a24'],
  ],
  cart: [
    ['#e0ab6c', '#a86f38', '#5e3816'], ['#ffc59a', '#d9753f', '#7c3216'], ['#ffffff', '#c5cddd', '#6d768c'],
    ['#fff6b0', '#ffc928', '#a35f00'], ['#dcffff', '#3fe0e4', '#0c7486'], ['#a08a92', '#564a55', '#211a24'],
  ],
}

export function PickIcon({ level, size = 56 }: { level: number; size?: number }) {
  const u = useId()
  const [l, b, d] = MATERIAL.pick[trackMaterial('pick', level)]
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={`${u}m`} x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stopColor={l} /><stop offset=".5" stopColor={b} /><stop offset="1" stopColor={d} /></linearGradient>
        <linearGradient id={`${u}s`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#5a3517" /><stop offset=".45" stopColor="#b98048" /><stop offset="1" stopColor="#6b411d" /></linearGradient>
      </defs>
      <g transform="rotate(42 32 32)">
        <rect x="28.500" y="14" width="7" height="46" rx="3" fill={`url(#${u}s)`} stroke="#2c1807" strokeWidth="1.200" />
        <path d="M29 48h6M29 52h6M29 56h6" stroke="#2c1807" strokeWidth="1.400" opacity=".7" />
        <path d="M1 26Q14 4 32 4T63 26Q48 15 32 15T1 26Z" fill={`url(#${u}m)`} stroke={d} strokeWidth="1.600" strokeLinejoin="round" />
        <path d="M6 20Q17 7 32 7" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".75" />
        <rect x="25.500" y="3" width="13" height="14" rx="2.500" fill={`url(#${u}m)`} stroke={d} strokeWidth="1.600" />
        <circle cx="32" cy="10" r="2.200" fill={d} />
      </g>
    </svg>
  )
}

export function CartIcon({ level, size = 56 }: { level: number; size?: number }) {
  const u = useId()
  const [l, b, d] = MATERIAL.cart[trackMaterial('cart', level)]
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={`${u}m`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={l} /><stop offset=".45" stopColor={b} /><stop offset="1" stopColor={d} /></linearGradient>
      </defs>
      <path d="M2 58h60" stroke="#6b7391" strokeWidth="3" strokeLinecap="round" />
      <path d="M10 58v4M22 58v4M34 58v4M46 58v4M56 58v4" stroke="#6b411d" strokeWidth="4" />
      <g stroke="#5e2f00" strokeWidth=".8">
        <path d="M12 24l7-11 9 3 4 8z" fill="#ffc928" /><path d="M26 24l4-14 11-2 7 9-2 7z" fill="#ffe36e" /><path d="M41 24l5-10 8 4 1 6z" fill="#e39200" />
        <path d="M30 10l11-2-6 9z" fill="#fff6b8" stroke="none" />
      </g>
      <path d="M5 23h54l-7 25H12z" fill={`url(#${u}m)`} stroke={d} strokeWidth="1.800" strokeLinejoin="round" />
      <path d="M20 26l3 20M32 26v20M44 26l-3 20" stroke={d} strokeWidth="1.800" opacity=".6" />
      <rect x="2.500" y="20" width="59" height="6.500" rx="3" fill={l} stroke={d} strokeWidth="1.600" />
      <path d="M6 22h38" stroke="#fff" strokeWidth="1.600" strokeLinecap="round" opacity=".7" />
      {[19, 45].map((x) => (
        <g key={x}><circle cx={x} cy="51" r="7" fill="#262b3f" stroke="#8d95ad" strokeWidth="2.600" /><circle cx={x} cy="51" r="2" fill="#dbe2f2" /></g>
      ))}
    </svg>
  )
}

/** Stollen: Holzrahmen, Leiter und Laterne */
export function ShaftIcon({ size = 56, color = '#ffd84d' }: { size?: number; color?: string }) {
  const u = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id={`${u}g`} cx=".5" cy=".62" r=".6"><stop offset="0" stopColor={color} stopOpacity=".75" /><stop offset="1" stopColor="#05060e" /></radialGradient>
        <linearGradient id={`${u}w`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d69a5b" /><stop offset="1" stopColor="#6b411d" /></linearGradient>
      </defs>
      <path d="M4 60V26L16 8 32 3l17 6 11 18v33z" fill="#3b4262" stroke="#1a1f36" strokeWidth="2" strokeLinejoin="round" />
      <path d="M4 26 16 8l6 9zM49 9l11 18-13-7zM32 3l17 6-20 6z" fill="#59628a" />
      <path d="M15 60V22h34v38z" fill={`url(#${u}g)`} />
      <g stroke="#c08a52" strokeWidth="3" strokeLinecap="round"><path d="M25 33v27M39 33v27" /><path d="M25 39h14M25 46h14M25 53h14" /></g>
      <g fill={`url(#${u}w)`} stroke="#2c1807" strokeWidth="1.400"><rect x="11" y="20" width="7.500" height="40" rx="1" /><rect x="45.500" y="20" width="7.500" height="40" rx="1" /><rect x="7" y="15" width="50" height="9" rx="1.500" /></g>
      <path d="M32 24v3" stroke="#0b0d1a" strokeWidth="2" /><rect x="28.500" y="26.500" width="7" height="8" rx="1.500" fill={color} stroke="#2c1807" strokeWidth="1.400" />
    </svg>
  )
}
