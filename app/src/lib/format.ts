import type { DistanceUnit, WeightUnit } from '../db/types'

const KG_PER_LB = 0.45359237
const KM_PER_MI = 1.609344

const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })
export const fmt = (n: number) => nf.format(n)
export const fmtInt = (n: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(n)

/** Volumen in kg -> Anzeige (Tonnen bei kg, volle lb bei lb). */
export function formatVolume(kg: number, unit: WeightUnit): string {
  if (unit === 'kg') return `${fmt(kg / 1000)} t`
  return `${fmtInt(kg / KG_PER_LB)} lb`
}

export function formatDistance(km: number, unit: DistanceUnit): string {
  return unit === 'km' ? `${fmt(km)} km` : `${fmt(km / KM_PER_MI)} mi`
}

export function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m > 0 ? (s ? `${m} min ${s} s` : `${m} min`) : `${s} s`
}

export function daysLeftInMonth(d = new Date()): number {
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  return last - d.getDate()
}
