import { useNavigate } from 'react-router-dom'
import { TREASURES, TREASURE_RARITY } from '../config/mine'
import { keptItems, useStock, useTreasures } from '../db/mine'
import type { Settings, TreasureRecord } from '../db/types'
import { useToday } from '../db/workouts'
import { starsOf, treasureWorth } from '../game/mine'
import { TreasureArt, TreasureCard, copiesOf } from '../ui/mine/TreasureCard'
import { useSale } from '../ui/mine/useSale'

export function TreasuryPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const today = useToday()
  const all = useTreasures()
  const { show, play } = useSale(s, today)
  const stock = useStock(today)
  if (!all || !stock) return null
  const items = keptItems(all)
  const fresh = all.filter((t) => t.state === 'new')
  const kept = all.filter((t) => t.state === 'kept')
  const found = new Set(all.map((t) => t.item))
  // Je Schatz eine Karte, das wertvollste Stück steht zum Verkauf. Seltenes zuerst.
  const best = new Map<string, TreasureRecord>()
  for (const t of kept) if (t.value > (best.get(t.item)?.value ?? -1)) best.set(t.item, t)
  const order = (t: TreasureRecord) => TREASURES.findIndex((x) => x.id === t.item)
  const cards = [...fresh, ...[...best.values()].sort((a, b) => order(b) - order(a))]

  return (
    <div className="app">
      <header className="header">
        <div><div className="eyebrow">Aus deinen Kisten</div><h1>Schatzkammer</h1></div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>
      <p className="muted" style={{ margin: 0 }}>
        Verkaufen bringt sofort Geld. Behalten erhöht deinen Verkaufspreis, solange der Schatz hier steht. Findest du denselben Schatz noch mal, bekommt er einen Stern und bringt mehr. Je mehr deine Workouts bringen, desto mehr sind auch deine Schätze wert.
      </p>
      {cards.map((t) => <TreasureCard key={t.state === 'kept' ? t.item : t.id} t={t} copies={copiesOf(all, t.item)} worth={treasureWorth(t, stock.lastValue, items)} settings={s} today={today} onSold={play} />)}
      <section className="section">
        <h2>Gefunden: {found.size} von {TREASURES.length}</h2>
        <div className="codex">
          {TREASURES.map((t) => (
            <div key={t.id} className={found.has(t.id) ? '' : 'unknown'} style={{ '--rar': TREASURE_RARITY[t.rarity].color } as React.CSSProperties}>
              <TreasureArt id={t.id} size={64} stars={starsOf(copiesOf(all, t.id))} />
              <strong>{found.has(t.id) ? t.name : '???'}</strong>
              <small>{TREASURE_RARITY[t.rarity].label}</small>
            </div>
          ))}
        </div>
      </section>
      {show}
    </div>
  )
}
