import type { Settings } from '../db/types'
import type { BodyKind } from '../game/body'
import { fmt, fromDisplayWeight } from './format'

type Units = Pick<Settings, 'weightUnit'>
const CM_PER_IN = 2.54

/** Wer in Pfund rechnet, misst in Zoll */
export const bodyUnit = (kind: BodyKind, s: Units) => (kind === 'weight' ? s.weightUnit : s.weightUnit === 'kg' ? 'cm' : 'in')
/** In der eingestellten Einheit, ungerundet */
export const bodyExact = (kind: BodyKind, v: number, s: Units) => (s.weightUnit === 'kg' ? v : kind === 'weight' ? v / fromDisplayWeight(1, 'lb') : v / CM_PER_IN)
export const bodyShown = (kind: BodyKind, v: number, s: Units) => Math.round(bodyExact(kind, v, s) * 10) / 10
export const bodyStored = (kind: BodyKind, v: number, s: Units) => (kind === 'weight' ? fromDisplayWeight(v, s.weightUnit) : s.weightUnit === 'kg' ? v : v * CM_PER_IN)
export const bodyText = (kind: BodyKind, v: number, s: Units) => `${fmt(bodyShown(kind, v, s))} ${bodyUnit(kind, s)}`
/** Unterschied mit Vorzeichen, ohne Wertung */
export function bodyChange(kind: BodyKind, d: number, s: Units): string {
  const v = bodyShown(kind, Math.abs(d), s)
  return v === 0 ? 'unverändert' : `${d > 0 ? '+' : '−'}${fmt(v)} ${bodyUnit(kind, s)}`
}
