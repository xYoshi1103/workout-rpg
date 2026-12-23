import { CARDS, DRAFT, RARITY, type DraftCard } from '../config/draft'

const pickWeighted = (cards: readonly DraftCard[], rnd: () => number): DraftCard => {
  const total = cards.reduce((a, c) => a + RARITY[c.rarity].weight, 0)
  let r = rnd() * total
  return cards.find((c) => (r -= RARITY[c.rarity].weight) < 0) ?? cards[cards.length - 1]
}

/**
 * Bietet Karten an: verschieden, nach Seltenheit gewichtet. Karten aus `recent` werden
 * vermieden, solange genug andere da sind.
 */
export function drawOffer(rnd: () => number, recent: readonly string[] = [], count: number = DRAFT.offer): string[] {
  let pool = CARDS.filter((c) => !recent.includes(c.id))
  if (pool.length < count) pool = [...CARDS]
  const out: string[] = []
  while (out.length < count && pool.length) {
    const c = pickWeighted(pool, rnd)
    out.push(c.id)
    pool = pool.filter((x) => x.id !== c.id)
  }
  return out
}
