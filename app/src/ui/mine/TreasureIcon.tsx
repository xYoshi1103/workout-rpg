import { useId, type ReactNode } from 'react'
import { TREASURE_BY_ID, TREASURE_RARITY } from '../../config/mine'

type Defs = (name: string) => string

/** Eigene Zeichnungen auf 96 × 96. `g` liefert die Verweise auf die Verläufe. */
const ART: Record<string, (g: Defs) => ReactNode> = {
  schallplatte: (g) => (
    <>
      <circle cx="48" cy="48" r="36" fill={g('disc')} stroke="#05060d" strokeWidth="2" />
      {[31, 27, 23, 19].map((r) => <circle key={r} cx="48" cy="48" r={r} fill="none" stroke="#5b648a" strokeWidth=".9" opacity=".7" />)}
      <path d="M48 48 20 25A36 36 0 0 1 36 14zM48 48l28 23a36 36 0 0 1-16 11z" fill="#fff" opacity=".2" />
      <circle cx="48" cy="48" r="13.500" fill={g('cyan')} stroke="#083b52" strokeWidth="1.500" /><circle cx="48" cy="48" r="3.200" fill="#0b0d1a" />
      <path d="M41 42a9 9 0 0 1 8-4" stroke="#fff" strokeWidth="2.400" strokeLinecap="round" fill="none" opacity=".85" />
    </>
  ),
  namensschild: (g) => (
    <>
      <path d="M70 26q12-14 16-4t-14 12" fill="none" stroke="#dfe5f7" strokeWidth="3" strokeLinecap="round" />
      <path d="M12 52 56 20l22 6 5 22-44 32z" fill={g('wood')} stroke="#3b210c" strokeWidth="2.500" strokeLinejoin="round" />
      <path d="M12 52 56 20l22 6" fill="none" stroke="#ffe5bd" strokeWidth="2.200" opacity=".8" />
      <circle cx="70" cy="35" r="5" fill="#0b0d1a" stroke="#ffd84d" strokeWidth="2.500" />
      <path d="M29 53l20-14.500M35 61l25-18M41 69l12-8.700" stroke="#4d2d12" strokeWidth="3.600" strokeLinecap="round" />
    </>
  ),
  sattel: (g) => (
    <>
      <path d="M31 56l-5 24M65 56l5 24" stroke="#c79a62" strokeWidth="4" /><path d="M18 80h16v5a8 8 0 0 1-16 0zM62 80h16v5a8 8 0 0 1-16 0z" fill="none" stroke="#dbe4f5" strokeWidth="3.500" />
      <path d="M14 32q3-13 13-9 21 15 42 0 10-4 13 9 5 15 0 28-10 9-19-3-15-9-30 0-9 12-19 3-5-13 0-28z" fill={g('leather')} stroke="#331404" strokeWidth="2.500" strokeLinejoin="round" />
      <path d="M22 33q26 18 52 0" fill="none" stroke="#ffcf9e" strokeWidth="3" strokeLinecap="round" opacity=".7" />
      <path d="M20 44q28 16 56 0M20 55q8 4 14-4M76 55q-8 4-14-4" fill="none" stroke="#ffd9a8" strokeWidth="1.500" strokeDasharray="3 3" />
      <circle cx="48" cy="45" r="4" fill="#ffd84d" stroke="#7a4300" strokeWidth="1.500" />
    </>
  ),
  enderperle: (g) => (
    <>
      <circle cx="48" cy="48" r="33" fill={g('pearl')} stroke="#032a28" strokeWidth="2" />
      <path d="M48 26q19 5 17 23T44 66 32 48t14-12 11 11-9 9-7-8" fill="none" stroke="#a9ffe9" strokeWidth="3.500" strokeLinecap="round" opacity=".85" />
      <ellipse cx="35" cy="30" rx="10" ry="5.500" transform="rotate(-35 35 30)" fill="#fff" opacity=".75" />
    </>
  ),
  goldapfel: (g) => (
    <>
      <path d="M48 28q-1-12 6-18" fill="none" stroke="#6b411d" strokeWidth="5" strokeLinecap="round" /><path d="M54 21q8-14 23-9-5 14-23 9z" fill={g('green')} stroke="#0a4a22" strokeWidth="1.500" />
      <path d="M48 30q-9-8-20-3-16 8-12 30 5 27 22 28 6 0 10-3 4 3 10 3 17-1 22-28 4-22-12-30-11-5-20 3z" fill={g('gold')} stroke="#8a4b00" strokeWidth="2.500" />
      <path d="M26 41q-6 10 0 22" fill="none" stroke="#fffbe0" strokeWidth="6" strokeLinecap="round" opacity=".9" />
      <path d="M66 40q8 14-3 30" fill="none" stroke="#c36c00" strokeWidth="4" strokeLinecap="round" opacity=".5" />
    </>
  ),
  dreizack: (g) => (
    <g transform="rotate(38 48 48)">
      <rect x="44.500" y="34" width="7" height="57" rx="3" fill={g('sea')} stroke="#05333a" strokeWidth="1.600" />
      <path d="M44 38V16l4-13 4 13v22zM24 16l4-10 5 11v10q0 7 11 8v7Q25 41 25 28zM72 16 68 6l-5 11v10q0 7-11 8v7q19-1 19-14z" fill={g('cyan')} stroke="#05333a" strokeWidth="2" strokeLinejoin="round" />
      <path d="M46.500 32V16M28.500 27V14" stroke="#fff" strokeWidth="1.800" strokeLinecap="round" opacity=".8" /><rect x="40" y="38" width="16" height="6" rx="2" fill="#ffd84d" stroke="#8a4b00" strokeWidth="1.500" />
      <path d="M45 58h6M45 64h6M45 70h6" stroke="#ffd84d" strokeWidth="2" />
    </g>
  ),
  herz: (g) => (
    <>
      <path d="M48 85Q9 58 12 33 15 14 32 14q11 0 16 11 5-11 16-11 17 0 20 19 3 25-36 52z" fill={g('blue')} stroke="#04205c" strokeWidth="2.500" strokeLinejoin="round" />
      <path d="M48 25 32 40l16 45 16-45z" fill="#9fe6ff" opacity=".5" /><path d="M48 25l16 15-16 45z" fill="#04205c" opacity=".3" /><path d="M12 33l20 7-6-24zM84 33l-20 7 6-24z" fill="#d8f7ff" opacity=".35" />
      <path d="M20 33q1-11 11-12" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".9" />
      <path d="M28 55q6-5 11 0t11 0 11 0 8 0" fill="none" stroke="#e8fdff" strokeWidth="2.600" strokeLinecap="round" opacity=".8" />
    </>
  ),
  totem: (g) => (
    <>
      <path d="M31 47 7 39v13l24 11zM65 47l24-8v13L65 63z" fill={g('gold')} stroke="#7a4300" strokeWidth="2.200" strokeLinejoin="round" />
      <path d="M12 44v8M18 46v9M84 44v8M78 46v9" stroke="#a35f00" strokeWidth="2" />
      <path d="M30 14q18-9 36 0v31H30zM31 45h34l-5 42H36z" fill={g('gold')} stroke="#7a4300" strokeWidth="2.500" strokeLinejoin="round" />
      <path d="M34 16q14-6 23-3" fill="none" stroke="#fffbe0" strokeWidth="3" strokeLinecap="round" />
      <path d="M34 27h10v7H34zM52 27h10v7H52z" fill="#0f7a3c" stroke="#05401d" strokeWidth="1.200" /><path d="M36 28h4v3h-4zM54 28h4v3h-4z" fill="#8dffb6" />
      <path d="M46 31h4v9h-4z" fill="#b87200" /><path d="M41 42h14" stroke="#7a4300" strokeWidth="2.400" strokeLinecap="round" />
      <path d="M48 52l8 8-8 9-8-9z" fill={g('green')} stroke="#05401d" strokeWidth="1.500" /><path d="M40 77h16" stroke="#a35f00" strokeWidth="2.500" />
    </>
  ),
  netherstern: (g) => (
    <>
      <circle cx="48" cy="48" r="44" fill={g('halo')} />
      <path d="M48 3 56 34 78 18 62 40 93 48 62 56 78 78 56 62 48 93 40 62 18 78 34 56 3 48 34 40 18 18 40 34z" fill={g('star')} stroke="#7f8fc9" strokeWidth="1.600" strokeLinejoin="round" />
      <path d="M48 3v45L40 34zM93 48H48l14 8zM48 93V48l-8 14zM3 48h45l-14-8z" fill="#8fa2e6" opacity=".45" />
      <path d="M48 34l14 14-14 14-14-14z" fill="#fff" /><circle cx="48" cy="48" r="5" fill="#fff6c2" />
    </>
  ),
  elytra: (g) => (
    <>
      <path d="M46 13Q21 9 11 34 3 62 20 87q5-7 9-15 4 6 5 12 11-14 12-36z" fill={g('wing')} stroke="#2b2149" strokeWidth="2.500" strokeLinejoin="round" />
      <path d="M50 13q25-4 35 21 8 28-9 53-5-7-9-15-4 6-5 12-11-14-12-36z" fill={g('wing')} stroke="#2b2149" strokeWidth="2.500" strokeLinejoin="round" />
      <g fill="none" stroke="#efe8ff" strokeWidth="2" strokeLinecap="round" opacity=".65"><path d="M42 19Q22 26 18 52q-1 14 2 27M43 27Q30 38 29 66M44 38q-7 13-9 36" /><path d="M54 19q20 7 24 33 1 14-2 27M53 27q13 11 14 39M52 38q7 13 9 36" /></g>
      <path d="M17 34q6-15 20-16" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      <path d="M42 10h12v9l-6 7-6-7z" fill="#ffd84d" stroke="#8a4b00" strokeWidth="1.800" strokeLinejoin="round" />
    </>
  ),
  drachenei: (g) => (
    <>
      <circle cx="48" cy="52" r="44" fill={g('egghalo')} />
      <path d="M48 7Q75 21 78 56q0 30-30 32-30-2-30-32Q21 21 48 7z" fill={g('egg')} stroke="#050109" strokeWidth="2.500" />
      <g fill="#b45cff"><path d="M36 30l6 4-5 6-6-5zM56 24l6 6-6 5-5-6zM62 44l8 4-6 7-7-5zM28 50l7 5-6 7-6-7zM46 46l7 6-7 7-6-7zM56 66l8 3-5 8-8-5zM36 70l7 3-4 7-7-4z" opacity=".85" /></g>
      <g fill="#f3d9ff"><path d="M38 31l3 2-3 3zM57 26l3 3-3 2zM46 48l3 3-3 3zM64 46l3 2-3 3z" /></g>
      <path d="M31 33q4-10 11-15" fill="none" stroke="#fff" strokeWidth="4.500" strokeLinecap="round" opacity=".55" />
    </>
  ),
  meteorkern: (g) => (
    <>
      <path d="M58 40Q76 16 92 5 86 27 72 48zM46 30Q56 14 66 8q-1 14-8 26zM66 54q12-8 22-10-6 12-18 18z" fill={g('fire')} />
      <path d="M20 40l14-14 20 1 15 14 1 20-13 18-22 5-17-11-6-18z" fill={g('rock')} stroke="#160605" strokeWidth="2.500" strokeLinejoin="round" />
      <path d="M20 40l14-14 8 12-10 10zM54 27l15 14-15 2-12-5z" fill="#9b7a78" opacity=".6" />
      <path d="M43 40l12 6 3 13-9 11-14-3-5-14z" fill={g('core')} stroke="#ffdf70" strokeWidth="1.600" /><path d="M43 40l3 14-16-1M46 54l12 5M46 54l3 16" stroke="#fff3b5" strokeWidth="1.600" fill="none" />
      <path d="M30 53l-13 6M35 67l-6 11M58 59l11 5M55 46l8-7" stroke="#ff9a3d" strokeWidth="2.600" strokeLinecap="round" />
    </>
  ),
  kompass: (g) => (
    <>
      <circle cx="48" cy="48" r="38" fill={g('iron')} stroke="#1c2233" strokeWidth="2.500" /><circle cx="48" cy="48" r="29" fill={g('disc')} stroke="#0b0f1e" strokeWidth="2" />
      <path d="M48 22v6M48 68v6M22 48h6M68 48h6" stroke="#ffd84d" strokeWidth="3" strokeLinecap="round" /><path d="M30 30l3 3M63 63l3 3M66 30l-3 3M33 63l-3 3" stroke="#8fa0cc" strokeWidth="2" strokeLinecap="round" />
      <path d="M63 29 53 52l-10-8z" fill={g('red')} stroke="#4d0510" strokeWidth="1.500" strokeLinejoin="round" /><path d="M33 67l10-23 10 8z" fill="#eef3ff" stroke="#56617f" strokeWidth="1.500" strokeLinejoin="round" />
      <circle cx="48" cy="48" r="4" fill="#ffd84d" stroke="#7a4300" strokeWidth="1.500" /><path d="M18 36q7-16 23-20" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".8" />
    </>
  ),
  uhr: (g) => (
    <>
      <path d="M42 4h12v9H42z" fill={g('gold')} stroke="#7a4300" strokeWidth="2" /><circle cx="48" cy="51" r="37" fill={g('gold')} stroke="#7a4300" strokeWidth="2.500" />
      <path d="M20 51a28 28 0 0 1 56 0z" fill={g('blue')} /><path d="M20 51a28 28 0 0 0 56 0z" fill="#141833" /><circle cx="48" cy="51" r="28" fill="none" stroke="#7a4300" strokeWidth="2.500" />
      <circle cx="48" cy="35" r="7" fill="#fff0a0" stroke="#ffb52e" strokeWidth="2" /><path d="M51 61a7 7 0 1 0 4 11 8 8 0 0 1-4-11z" fill="#dfe6ff" /><path d="M32 62l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM66 59l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="#fff" />
      <path d="M48 51l13-10M48 51l-6-7" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><circle cx="48" cy="51" r="3.500" fill="#ffd84d" stroke="#7a4300" strokeWidth="1.200" /><path d="M17 42q4-17 19-23" fill="none" stroke="#fffbe0" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  trank: (g) => (
    <>
      <path d="M39 22h18v14q20 9 20 29 0 23-29 23T19 65q0-20 20-29z" fill="#cfe4ff" opacity=".32" stroke="#e7f1ff" strokeWidth="3" strokeLinejoin="round" />
      <path d="M25 56q11-6 23 0t23-1q3 5 3 10 0 19-26 19T22 65q0-5 3-9z" fill={g('red')} /><path d="M25 56q11-6 23 0t23-1" fill="none" stroke="#ffc1d0" strokeWidth="2.500" />
      <circle cx="37" cy="69" r="3.500" fill="#ffd0dc" opacity=".9" /><circle cx="55" cy="74" r="2.600" fill="#ffd0dc" opacity=".9" /><circle cx="59" cy="64" r="2" fill="#ffd0dc" /><path d="M48 62v14M41 69h14" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <rect x="35" y="18" width="26" height="7" rx="3" fill="#e7f1ff" stroke="#8ea0c4" strokeWidth="1.500" /><path d="M40 7h16v11H40z" fill={g('wood')} stroke="#3b210c" strokeWidth="2" /><path d="M29 50q4-8 11-11" fill="none" stroke="#fff" strokeWidth="4.500" strokeLinecap="round" opacity=".9" />
    </>
  ),
  laterne: (g) => (
    <>
      <circle cx="48" cy="56" r="40" fill={g('warm')} /><path d="M48 3a8 8 0 0 1 0 16 8 8 0 0 1 0-16z" fill="none" stroke="#8c98b5" strokeWidth="4" />
      <path d="M34 19h28l5 11H29z" fill={g('iron')} stroke="#141a2a" strokeWidth="2.200" strokeLinejoin="round" /><rect x="27" y="30" width="42" height="47" rx="4" fill={g('core')} stroke="#141a2a" strokeWidth="2.500" />
      <path d="M48 38q13 13 9 24-3 9-9 9t-9-9q-3-10 9-24z" fill="#fff6c8" /><path d="M48 52q6 7 4 12-1 4-4 4t-4-4q-2-5 4-12z" fill="#ff9d2e" />
      <path d="M38 30v47M58 30v47" stroke="#2c3550" strokeWidth="3" /><rect x="22" y="76" width="52" height="11" rx="3" fill={g('iron')} stroke="#141a2a" strokeWidth="2.200" /><path d="M36 23h15M27 80h22" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" opacity=".7" />
    </>
  ),
  shulker: (g) => (
    <>
      <path d="M48 8 86 26v42L48 88 10 68V26z" fill={g('purple')} stroke="#2a1036" strokeWidth="2.500" strokeLinejoin="round" /><path d="M48 8 86 26 48 45 10 26z" fill="#e7b9f2" opacity=".75" /><path d="M48 45l38-19v42L48 88z" fill="#2a1036" opacity=".35" />
      <path d="M48 16l22 10-22 11-22-11z" fill={g('purple')} stroke="#7a3f8c" strokeWidth="1.500" /><path d="M10 47l12 6v7l14 7v-7l12 6 12-6v7l14-7v-7l12-6" fill="none" stroke="#2a1036" strokeWidth="4" strokeLinejoin="round" />
      <path d="M10 45l12 6v7l14 7v-7l12 6" fill="none" stroke="#f5d5ff" strokeWidth="1.600" opacity=".8" /><path d="M14 29l30 15" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" opacity=".6" />
    </>
  ),
  enderauge: (g) => (
    <>
      <circle cx="48" cy="48" r="44" fill={g('eyehalo')} /><circle cx="48" cy="48" r="33" fill={g('eye')} stroke="#0c3d22" strokeWidth="2.500" />
      <path d="M17 48q31-30 62 0-31 30-62 0z" fill="#eaffb8" stroke="#1b5a2c" strokeWidth="2.500" /><circle cx="48" cy="48" r="13.500" fill={g('green')} /><path d="M48 33q7 15 0 30-7-15 0-30z" fill="#04150b" />
      <circle cx="43" cy="42" r="3.500" fill="#fff" /><path d="M24 30q7-11 19-12" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".75" /><path d="M31 71q16 10 33 1" fill="none" stroke="#c6ff7a" strokeWidth="2.500" strokeLinecap="round" opacity=".7" />
    </>
  ),
  buch: (g) => (
    <>
      <circle cx="48" cy="48" r="46" fill={g('egghalo')} opacity=".7" /><g transform="rotate(-8 48 48)">
        <path d="M22 80q-5 0-5-7l4 0h58v12H24z" fill="#f3ead0" stroke="#3a0f4e" strokeWidth="2" /><path d="M24 77h53M24 81h53" stroke="#b9a97c" strokeWidth="1.200" />
        <path d="M17 18q0-8 8-8h52q3 0 3 3v60H24q-7 0-7 6z" fill={g('purple')} stroke="#3a0f4e" strokeWidth="2.500" strokeLinejoin="round" /><path d="M27 11v62" stroke="#3a0f4e" strokeWidth="2.500" opacity=".6" />
        <path d="M66 10h14v14zM80 59v14H66z" fill={g('gold')} stroke="#7a4300" strokeWidth="1.500" strokeLinejoin="round" /><path d="M53 23l15 18-15 18-15-18z" fill="#2a0a44" stroke="#ffd84d" strokeWidth="2.500" strokeLinejoin="round" />
        <path d="M53 31v20M46 37l14 8M60 37l-14 8" stroke="#8df6ff" strokeWidth="2.800" strokeLinecap="round" /><path d="M33 17h26" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".55" />
      </g>
    </>
  ),
  lohenrute: (g) => (
    <>
      <circle cx="48" cy="48" r="46" fill={g('warm')} /><path d="M20 90q-14-14-3-31 1 9 7 11-2-13 9-20 0 11 8 14 1-8-2-14 17 11 11 29-6 15-30 11z" fill={g('fire')} opacity=".9" />
      <g transform="rotate(40 48 48)"><rect x="41" y="2" width="14" height="90" rx="5" fill={g('gold')} stroke="#8a3d00" strokeWidth="2.500" /><path d="M41 22l14-7M41 42l14-7M41 62l14-7M41 82l14-7" stroke="#d06a00" strokeWidth="3" /><path d="M45 8v76" stroke="#fffbe0" strokeWidth="2.800" strokeLinecap="round" opacity=".9" /></g>
      <path d="M22 13l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM78 62l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fff3b5" />
    </>
  ),
  drachenkopf: (g) => (
    <>
      <path d="M27 32Q9 24 8 5q14 5 25 17zM69 32Q87 24 88 5 74 10 63 22z" fill={g('iron')} stroke="#0b0d16" strokeWidth="2.200" strokeLinejoin="round" />
      <path d="M24 28q24-15 48 0l7 20-13 11-3 25q-15 9-30 0l-3-25-13-11z" fill={g('dragon')} stroke="#030208" strokeWidth="2.800" strokeLinejoin="round" /><path d="M48 21v26M36 26l5 18M60 26l-5 18" stroke="#6d6390" strokeWidth="2.200" strokeLinecap="round" />
      <path d="M23 42l19 8-4 8-13-4zM73 42l-19 8 4 8 13-4z" fill="#ff7bff" stroke="#5b0a7a" strokeWidth="1.800" strokeLinejoin="round" /><path d="M31 47l5 7M65 47l-5 7" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" />
      <path d="M41 68l3 4M55 68l-3 4" stroke="#b45cff" strokeWidth="3" strokeLinecap="round" /><path d="M34 77l3 8 4-6 3 7 4-6 4 6 3-7 4 6 3-8" fill="#f2efff" stroke="#030208" strokeWidth="1.500" strokeLinejoin="round" /><path d="M28 30q8-6 16-7" fill="none" stroke="#c9bdf2" strokeWidth="3" strokeLinecap="round" opacity=".8" />
    </>
  ),
  zauberapfel: (g) => (
    <>
      <circle cx="48" cy="52" r="46" fill={g('egghalo')} /><path d="M48 28q-1-12 6-18" fill="none" stroke="#6b411d" strokeWidth="5" strokeLinecap="round" /><path d="M54 21q8-14 23-9-5 14-23 9z" fill={g('purple')} stroke="#3a0f4e" strokeWidth="1.500" />
      <path d="M48 30q-9-8-20-3-16 8-12 30 5 27 22 28 6 0 10-3 4 3 10 3 17-1 22-28 4-22-12-30-11-5-20 3z" fill={g('gold')} stroke="#7a2ba8" strokeWidth="3" />
      <path d="M19 62q14-18 28-10t31-12M26 76q15-14 27-8t22-9" fill="none" stroke="#d47bff" strokeWidth="5" strokeLinecap="round" opacity=".75" /><path d="M26 41q-4 6-3 13" fill="none" stroke="#fffbe0" strokeWidth="6" strokeLinecap="round" />
      <path d="M60 34l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM36 62l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500zM10 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM87 68l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#fff" />
    </>
  ),
  streitkolben: (g) => (
    <g transform="rotate(42 48 48)">
      <rect x="43" y="42" width="10" height="52" rx="3" fill={g('cyan')} stroke="#0b2b3a" strokeWidth="2.200" /><path d="M43 60l10-5M43 70l10-5M43 80l10-5" stroke="#0a6272" strokeWidth="2.500" /><rect x="40" y="88" width="16" height="7" rx="2.500" fill={g('iron')} stroke="#141a2a" strokeWidth="2" />
      <path d="M25 4h46l6 9v24l-6 9H25l-6-9V13z" fill={g('iron')} stroke="#141a2a" strokeWidth="2.800" strokeLinejoin="round" /><path d="M31 4v42M65 4v42" stroke="#29324a" strokeWidth="3" /><path d="M19 13l-6 5v14l6 5M77 13l6 5v14l-6 5" fill="#7b88a8" stroke="#141a2a" strokeWidth="2.200" strokeLinejoin="round" />
      <path d="M48 11l12 14-12 14-12-14z" fill={g('blue')} stroke="#d8f7ff" strokeWidth="2" strokeLinejoin="round" /><path d="M48 15l7 9-7 1z" fill="#fff" opacity=".8" /><path d="M24 9h20" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".75" />
    </g>
  ),
  endkristall: (g) => (
    <>
      <circle cx="48" cy="44" r="46" fill={g('pinkhalo')} /><path d="M26 82h44l7 11H19z" fill={g('dragon')} stroke="#050109" strokeWidth="2.200" strokeLinejoin="round" /><path d="M30 86h20" stroke="#ff7bff" strokeWidth="2.500" strokeLinecap="round" />
      <path d="M48 3l34 19v40L48 81 14 62V22z" fill="#ffd9f6" opacity=".2" stroke="#fff" strokeWidth="3" strokeLinejoin="round" /><path d="M14 22l34 19 34-19M48 41v40" fill="none" stroke="#ffc4f1" strokeWidth="2" opacity=".85" />
      <path d="M48 14l23 28-23 28-23-28z" fill="none" stroke="#8df6ff" strokeWidth="3" strokeLinejoin="round" /><path d="M48 23l16 10v18L48 61 32 51V33z" fill={g('magenta')} stroke="#6b0758" strokeWidth="2" strokeLinejoin="round" /><path d="M48 23l16 10-16 9-16-9z" fill="#fff" opacity=".6" /><path d="M48 42l16-9v18L48 61z" fill="#6b0758" opacity=".35" />
      <path d="M19 25l17-10" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".8" /><path d="M80 6l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM12 68l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#fff" />
    </>
  ),
}

const L = ({ id, c }: { id: string; c: string[] }) => (
  <linearGradient id={id} x1="0" y1="0" x2=".8" y2="1">{c.map((x, i) => <stop key={i} offset={i / (c.length - 1)} stopColor={x} />)}</linearGradient>
)
const R = ({ id, c, o }: { id: string; c: string[]; o?: number[] }) => (
  <radialGradient id={id} cx={o ? 0.5 : 0.36} cy={o ? 0.5 : 0.3} r={o ? 0.5 : 0.8}>{c.map((x, i) => <stop key={i} offset={i / (c.length - 1)} stopColor={x} stopOpacity={o?.[i] ?? 1} />)}</radialGradient>
)

export function TreasureIcon({ id, size = 64 }: { id: string; size?: number }) {
  const u = useId()
  const t = TREASURE_BY_ID[id]
  if (!t || !ART[id]) return null
  const color = TREASURE_RARITY[t.rarity].color
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden="true">
      <defs>
        <L id={`${u}gold`} c={['#fff8bd', '#ffc928', '#b56700']} /><L id={`${u}wood`} c={['#f0c58c', '#bd8145', '#74451a']} /><L id={`${u}leather`} c={['#d9793a', '#9a4617', '#4a1c06']} />
        <L id={`${u}cyan`} c={['#d5ffff', '#35cfd8', '#0a6272']} /><L id={`${u}sea`} c={['#8ef0e4', '#1c8f92', '#07424d']} /><L id={`${u}green`} c={['#a5ffc6', '#1fc765', '#07602c']} />
        <L id={`${u}blue`} c={['#8fe3ff', '#1c7df0', '#0b2f9c']} /><L id={`${u}star`} c={['#ffffff', '#e9efff', '#a9b8ee']} /><L id={`${u}wing`} c={['#e3d8ff', '#9384c9', '#4c3f7d']} />
        <L id={`${u}fire`} c={['#ff4d2e', '#ff9d2e', '#fff0a0']} /><L id={`${u}rock`} c={['#7d625f', '#46302f', '#1b0f10']} />
        <R id={`${u}disc`} c={['#4a5274', '#1c2036', '#0a0c18']} /><R id={`${u}pearl`} c={['#8dfbe0', '#12897a', '#04302f']} /><R id={`${u}egg`} c={['#5d2f86', '#231036', '#08030f']} /><R id={`${u}core`} c={['#fffbd0', '#ffb52e', '#e63c0a']} />
        <R id={`${u}halo`} c={['#ffffff', '#b9c6ff', '#b9c6ff']} o={[0.8, 0.25, 0]} /><R id={`${u}egghalo`} c={['#c06bff', '#8a2be8', '#8a2be8']} o={[0.8, 0.35, 0]} />
        <L id={`${u}red`} c={['#ff9db4', '#f0264f', '#7d0a2a']} /><L id={`${u}iron`} c={['#f4f7ff', '#9aa6c2', '#404a63']} /><L id={`${u}purple`} c={['#f0a8ff', '#a445c8', '#54207a']} /><L id={`${u}dragon`} c={['#57506f', '#231d36', '#0a0712']} /><L id={`${u}magenta`} c={['#ffc4f1', '#f03fc4', '#8a0f78']} />
        <R id={`${u}eye`} c={['#b8ff7a', '#2f9a4a', '#0a3d20']} /><R id={`${u}eyehalo`} c={['#8dff7a', '#3fd86a', '#3fd86a']} o={[0.7, 0.3, 0]} /><R id={`${u}warm`} c={['#ffd27a', '#ff8a2a', '#ff8a2a']} o={[0.75, 0.3, 0]} /><R id={`${u}pinkhalo`} c={['#ff9cf0', '#ff4fd0', '#ff4fd0']} o={[0.8, 0.35, 0]} />
        <R id={`${u}bg`} c={[color, color]} o={[0.34, 0]} />
      </defs>
      <circle cx="48" cy="48" r="48" fill={`url(#${u}bg)`} />
      <g transform="translate(5.800 5.800) scale(.88)">{ART[id]((n) => `url(#${u}${n})`)}</g>
    </svg>
  )
}
