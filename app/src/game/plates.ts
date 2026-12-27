import { LB_PLATES, PLATES, PLATE_BARS } from '../config/plates'
import type { WeightUnit } from '../db/types'

export interface Loading {
  /** Scheiben je Seite, die schwerste zuerst */
  plates: number[]
  /** Was sich mit den Scheiben nicht auflegen lässt (beide Seiten zusammen) */
  rest: number
}

/** Stangengewicht in der angezeigten Einheit: eigener Wert, sonst der übliche. null = keine Stangenübung. */
export function barFor(exerciseId: string, unit: WeightUnit, own?: Record<string, number>): number | null {
  const usual = PLATE_BARS[exerciseId]
  if (usual === undefined) return null
  return own?.[`${unit}:${exerciseId}`] ?? usual[unit]
}

/** Verteilt `total` (mit Stange) auf zwei Seiten. null = leichter als die Stange. */
export function loadBar(total: number, bar: number, unit: WeightUnit): Loading | null {
  let side = (total - bar) / 2
  if (side < -0.001) return null
  const plates: number[] = []
  for (const p of unit === 'kg' ? PLATES : LB_PLATES) {
    while (side >= p - 0.001) {
      plates.push(p)
      side -= p
    }
  }
  return { plates, rest: Math.round(Math.max(0, side) * 2 * 100) / 100 }
}
