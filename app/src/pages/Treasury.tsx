import { useNavigate } from 'react-router-dom'
import { TREASURES, TREASURE_RARITY } from '../config/mine'
import { useTreasures } from '../db/mine'
import type { Settings } from '../db/types'
import { useToday } from '../db/workouts'
import { TreasureCard } from '../ui/mine/TreasureCard'
import { TreasureIcon } from '../ui/mine/TreasureIcon'
import { useSale } from '../ui/mine/useSale'

export function TreasuryPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const today = useToday()
  const all = useTreasures()
  const { show, play } = useSale(s, today)
  if (!all) return null
  const fresh = all.filter((t) => t.state === 'new')
  const kept = all.filter((t) => t.state === 'kept')
  const found = new Set(all.map((t) => t.item))

  return (
    <div className="app">
      <header className="header">
        <div><div className="eyebrow">Aus deinen Kisten</div><h1>Schatzkammer</h1></div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>
      <p className="muted" style={{ margin: 0 }}>
        Verkaufen bringt sofort Geld. Behalten erhöht deinen Verkaufspreis, solange der Schatz hier steht. Der Verkaufswert steht seit dem Fund fest.
      </p>
      {[...fresh, ...kept].map((t) => <TreasureCard key={t.id} t={t} settings={s} today={today} onSold={play} />)}
      <section className="section">
        <h2>Gefunden: {found.size} von {TREASURES.length}</h2>
        <div className="codex">
          {TREASURES.map((t) => (
            <div key={t.id} className={found.has(t.id) ? '' : 'unknown'} style={{ '--rar': TREASURE_RARITY[t.rarity].color } as React.CSSProperties}>
              <TreasureIcon id={t.id} size={64} />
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
