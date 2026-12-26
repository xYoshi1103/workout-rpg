import { motion } from 'framer-motion'
import { TREASURE_BY_ID, TREASURE_RARITY } from '../../config/mine'
import { db } from '../../db/db'
import { keepTreasure, sellTreasure, type Sale } from '../../db/mine'
import type { Settings, TreasureRecord } from '../../db/types'
import { formatMoney } from '../../game/money'
import { buzz } from '../../lib/haptics'
import { mineSound, warmSounds } from '../../lib/mineSound'
import { TreasureIcon } from './TreasureIcon'

/** Ein Schatz mit der Entscheidung: jetzt Geld oder für immer bessere Preise. */
export function TreasureCard({ t, settings: s, today, onSold, reveal }: {
  t: TreasureRecord; settings: Settings; today: number; onSold: (sale: Sale, item: string) => void; reveal?: boolean
}) {
  const def = TREASURE_BY_ID[t.item]
  if (!def) return null
  const r = TREASURE_RARITY[def.rarity]
  const bonus = `+${Math.round(r.bonus * 100)} %`
  const sell = async () => {
    warmSounds(s.sound)
    const sale = await sellTreasure(db, t.id, today)
    if (sale) onSold(sale, t.item)
  }
  return (
    <motion.div
      className={`treasure r-${def.rarity}`}
      style={{ '--rar': r.color } as React.CSSProperties}
      initial={reveal && !s.reduceMotion ? { scale: 0.3, opacity: 0, rotate: -12 } : false}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 240, damping: 15 }}
    >
      <div className="treasure-art"><TreasureIcon id={t.item} size={reveal ? 132 : 84} /></div>
      <div className="treasure-text">
        <span className="eyebrow">{r.label}</span>
        <strong>{def.name}</strong>
        {t.state === 'kept' && <small className="muted">{bonus} auf jeden Verkaufspreis</small>}
        {t.state === 'sold' && <small className="muted">Verkauft für {formatMoney(t.value)}</small>}
      </div>
      {t.state !== 'sold' && (
        <div className="treasure-btns">
          <button className="btn-ghost" onClick={() => void sell()}>Verkaufen<small>{formatMoney(t.value)}</small></button>
          {t.state === 'new' && (
            <button className="btn-ghost keep" onClick={() => { void keepTreasure(db, t.id); mineSound(s.sound, 'vein'); buzz(s.haptics, [20, 40, 60]) }}>Behalten<small>{bonus} für immer</small></button>
          )}
        </div>
      )}
    </motion.div>
  )
}
