import { DROPS } from '../config/balance'
import { WHEEL } from '../config/engagement'
import { DROP_POOL } from './rewards'

export type SegmentKind = 'c' | 't' | 'f'

export interface SpinInput {
  owned: ReadonlySet<string>
  freezes: number
  /** Drehs seit dem letzten Sammelstück (ohne diesen) */
  missed: number
  pity: number
  maxFreezes?: number
  /** Jackpot (Meilenstein): immer ein Sammelstück, solange es eines gibt */
  jackpot?: boolean
  rnd: () => number
}

export interface SpinResult {
  /** Sammelstück ('theme:frost'), 'freeze' oder 'talent' */
  prize: string
  kind: SegmentKind
  /** Feld des Rades, auf dem es landet */
  segment: number
}

const pickOf = <T,>(list: readonly T[], rnd: () => number) => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))]

/**
 * Entscheidet den Gewinn. Das Rad dreht danach nur noch zum passenden Feld.
 * Ist der Sammelstück-Topf leer oder der Freeze-Vorrat voll, wird es ein Talentpunkt.
 */
export function spinWheel(i: SpinInput): SpinResult {
  const pool = DROP_POOL.filter((x) => !i.owned.has(x))
  const freezeOk = i.freezes < (i.maxFreezes ?? DROPS.maxFreezeStock)
  const forced = i.jackpot || i.missed + 1 >= i.pity
  const r = i.rnd()
  let kind: SegmentKind = 't'
  if (pool.length && (forced || r < WHEEL.cosmeticShare)) kind = 'c'
  else if (freezeOk && r < WHEEL.cosmeticShare + WHEEL.freezeShare) kind = 'f'
  const prize = kind === 'c' ? pickOf(pool, i.rnd) : kind === 'f' ? 'freeze' : 'talent'
  const slots = WHEEL.segments.flatMap((k, idx) => (k === kind ? [idx] : []))
  return { prize, kind, segment: pickOf(slots, i.rnd) }
}

/** Drehs in Folge ohne Sammelstück, aus den bisherigen Gewinnen (neueste zuletzt). */
export function missedSpins(prizes: readonly string[]): number {
  let n = 0
  for (let k = prizes.length - 1; k >= 0; k--) {
    if (prizes[k] === 'talent' || prizes[k] === 'freeze') n++
    else break
  }
  return n
}
