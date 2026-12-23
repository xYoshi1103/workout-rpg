import type { CSSProperties } from 'react'
import { RARITY, type DraftCard } from '../config/draft'

/** Eine Karte als Vorderseite. Rahmenfarbe = Seltenheit. */
export function DraftCardFace({ card, onClick, label }: { card: DraftCard; onClick?: () => void; label?: string }) {
  const r = RARITY[card.rarity]
  const style = { '--rar': r.color } as CSSProperties
  const body = (
    <>
      <span className="dcard-rarity">{r.name}</span>
      <strong className="dcard-name">{card.name}</strong>
      <span className="dcard-text">{card.text}</span>
      {label && <span className="dcard-label">{label}</span>}
    </>
  )
  return onClick ? (
    <button type="button" className="dcard" style={style} onClick={onClick} aria-label={`${card.name}, ${r.name}. ${card.text}`}>
      {body}
    </button>
  ) : (
    <div className="dcard static" style={style}>{body}</div>
  )
}
