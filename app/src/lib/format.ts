import type { DistanceUnit, WeightUnit } from '../db/types'

const KG_PER_LB = 0.45359237
const KM_PER_MI = 1.609344

const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })
export const fmt = (n: number) => nf.format(n)
export const fmtInt = (n: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(n)

/** Volumen in kg -> Anzeige (Tonnen bei kg, volle lb bei lb). */
export function formatVolume(kg: number, unit: WeightUnit): string {
  if (unit === 'kg') {
    const t = Math.round((kg / 1000) * 10) / 10
    return `${fmt(t)} ${t === 1 ? 'Tonne' : 'Tonnen'}`
  }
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

/** kg (intern) -> Anzeigewert in der gewaehlten Einheit (lb auf 0,5 gerundet). */
export function toDisplayWeight(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? Math.round(kg * 100) / 100 : Math.round((kg / KG_PER_LB) * 2) / 2
}
export function fromDisplayWeight(v: number, unit: WeightUnit): number {
  return unit === 'kg' ? v : v * KG_PER_LB
}
export const weightStepDisplay = (stepKg: number, unit: WeightUnit) => (unit === 'kg' ? stepKg : stepKg <= 1 ? 2.5 : 5)

export function formatWeight(kg: number, unit: WeightUnit): string {
  return `${fmt(toDisplayWeight(kg, unit))} ${unit}`
}

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** Pace aus Sekunden pro km, Anzeige als m:ss /km bzw. /mi. */
export function formatPace(secPerKm: number, unit: DistanceUnit): string {
  if (!secPerKm) return '–'
  const sec = Math.round(unit === 'km' ? secPerKm : secPerKm * KM_PER_MI)
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} /${unit}`
}
export const kmToDisplay = (km: number, unit: DistanceUnit) => (unit === 'km' ? km : km / KM_PER_MI)
export const displayToKm = (v: number, unit: DistanceUnit) => (unit === 'km' ? v : v * KM_PER_MI)

/** Gewichtsstufe einer Übung in kg, passend zur angezeigten Einheit (lb hat eigene Stufen). */
export const stepInKg = (stepKg: number, unit: WeightUnit) =>
  stepKg > 0 ? fromDisplayWeight(weightStepDisplay(stepKg, unit), unit) : 0

/** Lange deutsche Übungsnamen nur an der Wortfuge trennen („Schrägbank-drücken“), auch wenn der Browser keine Silben kennt */
export const softBreaks = (name: string): string =>
  name.replace(/(\p{L}{4})(drücken|heben|beugen?|beuger|strecker|ziehen|rudern|presse|curls)/gu, '$1\u00AD$2')
