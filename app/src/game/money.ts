/** Deutsche Zahlwörter: Mio., Mrd., Bio., Brd. ... Danach wissenschaftlich, das Spiel hat kein Ende. */
const UNITS = [
  'Mio.', 'Mrd.', 'Bio.', 'Brd.', 'Trio.', 'Trd.', 'Quadrio.', 'Quadrd.', 'Quintio.', 'Quintrd.', 'Sextio.', 'Sextrd.',
  'Septio.', 'Septrd.', 'Oktio.', 'Oktrd.', 'Nonio.', 'Nonrd.', 'Dezio.', 'Dezrd.',
]
const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 })

/** Zerlegt in Zahl und Einheit. Nie aufrunden: 999.999 bleibt unter der Million. */
export function moneyParts(n: number, digits = 2): { num: string; unit: string } {
  if (!(n >= 1e6)) return { num: nf.format(Math.floor(Math.max(0, n || 0))), unit: '' }
  // Fließkomma: 1e9 kann als 999999999.9 ankommen, deshalb den Exponenten nachziehen
  let e = Math.floor(Math.log10(n) / 3)
  if (n / 1000 ** e >= 1000) e++
  if (n / 1000 ** e < 1) e--
  const m = n / 1000 ** e
  const d = m >= 100 ? Math.max(0, digits - 1) : digits
  const num = (Math.floor(m * 10 ** d + 1e-9) / 10 ** d).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d })
  return { num, unit: UNITS[e - 2] ?? `×10^${e * 3}` }
}

export function formatMoney(n: number, digits = 2): string {
  const { num, unit } = moneyParts(n, digits)
  return unit ? `${num} ${unit}` : num
}

/** Alle Stellen ausgeschrieben, solange es lesbar ist. Beim Verkauf rattern so mehr Ziffern. */
export const fullMoney = (n: number): string => (n < 1e13 ? nf.format(Math.floor(Math.max(0, n))) : formatMoney(n, 4))
