import { TREASURE_BY_ID, TREASURE_RARITY } from '../../config/mine'
import { db } from '../../db/db'
import { keepTreasure, sellTreasure, type Sale } from '../../db/mine'
import type { Settings, TreasureRecord } from '../../db/types'
import { formatMoney } from '../../game/money'
import { buzz } from '../../lib/haptics'
import { mineSound, warmSounds } from '../../lib/mineSound'
import { TreasureIcon } from './TreasureIcon'

interface Props { t: TreasureRecord; settings: Settings; today: number; onSold: (sale: Sale, item: string) => void }

const bonusOf = (item: string) => `+${Math.round(TREASURE_RARITY[TREASURE_BY_ID[item].rarity].bonus * 100)} %`

/** Verkaufen oder behalten */
export function TreasureChoice({ t, settings: s, today, onSold }: Props) {
  if (t.state === 'sold') return null
  const sell = async () => {
    warmSounds(s.sound)
    const sale = await sellTreasure(db, t.id, today)
    if (sale) onSold(sale, t.item)
  }
  return (
    <div className="treasure-btns">
      <button className="btn-ghost" onClick={() => void sell()}>Verkaufen<small>{formatMoney(t.value)}</small></button>
      {t.state === 'new' && (
        <button className="btn-ghost keep" onClick={() => { void keepTreasure(db, t.id); mineSound(s.sound, 'vein'); buzz(s.haptics, [20, 40, 60]) }}>Behalten<small>{bonusOf(t.item)} für immer</small></button>
      )}
    </div>
  )
}

/** Ein Schatz mit der Entscheidung: jetzt Geld oder für immer bessere Preise. */
export function TreasureCard({ t, settings: s, today, onSold }: Props) {
  const def = TREASURE_BY_ID[t.item]
  if (!def) return null
  const r = TREASURE_RARITY[def.rarity]
  return (
    <div className={`treasure r-${def.rarity}`} style={{ '--rar': r.color } as React.CSSProperties}>
      <div className="treasure-art"><TreasureIcon id={t.item} size={84} /></div>
      <div className="treasure-text">
        <span className="eyebrow">{r.label}</span>
        <strong>{def.name}</strong>
        {t.state === 'kept' && <small className="muted">{bonusOf(t.item)} auf jeden Verkaufspreis</small>}
        {t.state === 'sold' && <small className="muted">Verkauft für {formatMoney(t.value)}</small>}
      </div>
      <TreasureChoice t={t} settings={s} today={today} onSold={onSold} />
    </div>
  )
}
