import type { CSSProperties } from 'react'
import { CARD_TYPE, RARITY, type DraftCard } from '../config/draft'

/** Eine Karte als Vorderseite. Rahmenfarbe = Seltenheit. */
export function DraftCardFace({ card, onClick, label }: { card: DraftCard; onClick?: () => void; label?: string }) {
  const r = RARITY[card.rarity]
  const style = { '--rar': r.color } as CSSProperties
  const body = (
    <>
      <span className="dcard-rarity">{r.name} · {CARD_TYPE[card.type]}</span>
      <strong className="dcard-name">{card.name}</strong>
      <span className="dcard-text">{card.text}</span>
      {label && <span className="dcard-label">{label}</span>}
    </>
  )
  return onClick ? (
    <button type="button" className="dcard" style={style} onClick={onClick} aria-label={`${label ? `${label}: ` : ''}${card.name}, ${r.name}, ${CARD_TYPE[card.type]}. ${card.text}`}>
      {body}
    </button>
  ) : (
    <div className="dcard static" style={style}>{body}</div>
  )
}
