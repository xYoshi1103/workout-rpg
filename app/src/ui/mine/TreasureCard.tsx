import { motion } from 'framer-motion'
import { STARS, TREASURE_BY_ID, TREASURE_RARITY } from '../../config/mine'
import { db } from '../../db/db'
import { keepTreasure, sellTreasure, type Sale } from '../../db/mine'
import type { Settings, TreasureRecord } from '../../db/types'
import { copyBonus, starsOf, treasureBonus } from '../../game/mine'
import { formatMoney } from '../../game/money'
import { buzz } from '../../lib/haptics'
import { mineSound, warmSounds } from '../../lib/mineSound'
import { TreasureIcon } from './TreasureIcon'

interface Props {
  t: TreasureRecord; settings: Settings; today: number; onSold: (sale: Sale, item: string) => void
  /** Heutiger Verkaufswert */
  worth: number
  /** So viele gleiche Schätze sind schon behalten (ein behaltener zählt selbst mit) */
  copies: number
}

const plus = (x: number) => `+${(x * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`
export const copiesOf = (all: readonly TreasureRecord[], item: string) => all.filter((t) => t.item === item && t.state === 'kept').length

const STAR = 'M12 1.800l3.100 6.700 7.300.900-5.400 5 1.400 7.200L12 18l-6.400 3.600L7 14.400l-5.400-5 7.300-.900z'

export function Stars({ n, pop }: { n: number; /** Neue Sterne springen herein */ pop?: boolean }) {
  return (
    <span className="tart-stars" role="img" aria-label={`${n} von ${STARS.max} Sternen`}>
      {Array.from({ length: n }, (_, i) => (
        <motion.svg key={i} viewBox="0 0 24 24" initial={pop ? { scale: 4, rotate: -180, opacity: 0 } : false} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 15 }}>
          <path d={STAR} />
        </motion.svg>
      ))}
    </span>
  )
}

/** Schatz mit Sternen. Je mehr Sterne, desto edler der Rahmen. */
export function TreasureArt({ id, size, stars }: { id: string; size: number; stars: number }) {
  return (
    <span className={`tart st-${stars}`} style={{ '--sz': `${size}px` } as React.CSSProperties}>
      {stars > 0 && <span className="tart-ring" aria-hidden="true" />}
      <TreasureIcon id={id} size={size} />
      {stars > 0 && <Stars n={stars} />}
    </span>
  )
}

/** Verkaufen oder behalten. Ein doppelter Schatz wertet den vorhandenen auf. */
export function TreasureChoice({ t, settings: s, today, onSold, copies, worth }: Props) {
  if (t.state === 'sold') return null
  const next = starsOf(copies + 1)
  const sell = async () => {
    warmSounds(s.sound)
    const sale = await sellTreasure(db, t.id, today)
    if (sale) onSold(sale, t.item)
  }
  return (
    <div className="treasure-btns">
      <button className="btn-ghost" onClick={() => void sell()}>{t.state === 'kept' && copies > 1 ? 'Einen verkaufen' : 'Verkaufen'}<small>{formatMoney(worth)}</small></button>
      {t.state === 'new' && (
        <button className="btn-ghost keep" onClick={() => { void keepTreasure(db, t.id); mineSound(s.sound, copies > 0 ? 'open1' : 'vein'); buzz(s.haptics, [20, 40, 60]) }}>
          {copies === 0 ? 'Behalten' : next > starsOf(copies) ? `Auf ${next} ${next === 1 ? 'Stern' : 'Sterne'}` : 'Behalten'}
          <small>{plus(copyBonus(t.item, copies + 1))} für immer</small>
        </button>
      )}
    </div>
  )
}

/** Ein Schatz mit der Entscheidung: jetzt Geld oder für immer bessere Preise. Gleiche behaltene teilen sich eine Karte. */
export function TreasureCard({ t, settings: s, today, onSold, copies, worth }: Props) {
  const def = TREASURE_BY_ID[t.item]
  if (!def) return null
  const r = TREASURE_RARITY[def.rarity]
  const stars = t.state === 'kept' ? starsOf(copies) : 0
  return (
    <div className={`treasure r-${def.rarity}`} style={{ '--rar': r.color } as React.CSSProperties}>
      <div className="treasure-art"><TreasureArt id={t.item} size={116} stars={stars} /></div>
      <div className="treasure-text">
        <span className="eyebrow">{r.label}</span>
        <strong>{def.name}</strong>
        {t.state === 'kept' && (
          <small className="muted">
            {plus(treasureBonus(Array.from({ length: copies }, () => t.item)))} auf jeden Verkaufspreis
            {copies > 1 && <><br />{copies} Stück{stars < STARS.max ? ', der nächste bringt einen Stern' : ', alle Sterne geschafft'}</>}
          </small>
        )}
        {t.state === 'new' && copies > 0 && <small className="muted">Du hast schon {copies === 1 ? 'einen' : copies}. Behalten wertet ihn auf.</small>}
      </div>
      <TreasureChoice t={t} settings={s} today={today} onSold={onSold} copies={copies} worth={worth} />
    </div>
  )
}
