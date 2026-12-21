import { COMPARES, type CompareItem } from '../config/engagement'

export interface Comparison {
  item: CompareItem
  count: number
  /** z. B. "Das ist so viel wie 6 Elefanten." */
  text: string
}

/** Größter Vergleich, der in die Last passt. null unter dem kleinsten. */
export function compareLoad(kg: number): Comparison | null {
  const item = [...COMPARES].reverse().find((c) => kg >= c.kg)
  if (!item) return null
  const count = Math.floor(kg / item.kg)
  const what = count === 1 ? item.one : `${count.toLocaleString('de-DE')} ${item.many}`
  return { item, count, text: `Das ist so viel wie ${what}.` }
}

/** Nächster Vergleich über der Last und wie viel noch fehlt. */
export function nextCompare(kg: number): { item: CompareItem; missingKg: number } | null {
  const item = COMPARES.find((c) => c.kg > kg)
  return item ? { item, missingKg: item.kg - kg } : null
}
