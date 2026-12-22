import { useNavigate } from 'react-router-dom'
import { TALENTS } from '../config/talents'
import { db } from '../db/db'
import { buyTalent, resetTalents, useChests, useHero, useLuck, useSpins } from '../db/engagement'
import { useMetrics } from '../db/history'
import { almostThere } from '../game/achievements'
import { fmtInt } from '../lib/format'
import { HubLinks } from '../ui/HubLinks'
import { canBuyTalent } from '../game/hero'
import { Emblem } from '../ui/Emblem'

export function HeroPage() {
  const nav = useNavigate()
  const hero = useHero()
  const spinsOpen = useSpins()?.open ?? 0
  const luck = useLuck()
  const chestsOpen = useChests()?.waiting.length ?? 0
  const ach = useMetrics()
  const close = ach ? almostThere(ach.metrics, ach.unlocked) : null
  const owned = hero?.talents ?? new Set<string>()

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Belohnungen</div>
          <h1>Glück</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>

      <HubLinks
        label="Glück"
        items={[
          { to: '/gluecksrad', title: 'Glücksrad', sub: spinsOpen > 0 ? `${spinsOpen} ${spinsOpen === 1 ? 'Dreh wartet' : 'Drehs warten'}` : 'Drehs durch Plan und Ziele', hot: spinsOpen > 0 },
          { to: '/truhen', title: 'Truhen', sub: chestsOpen > 0 ? `${chestsOpen} ${chestsOpen === 1 ? 'Truhe wartet' : 'Truhen warten'}` : luck ? `Glücksleiste ${luck.filled}/${luck.goal}` : 'Für echte Rekorde', hot: chestsOpen > 0 },
          { to: '/meisterschaft', title: 'Karten', sub: 'Eine Karte je Übung, mit Rang und Glanz' },
          { to: '/belohnungen', title: 'Sammlung', sub: 'Farben, Embleme, Titel' },
          {
            to: '/erfolge',
            title: 'Abzeichen und Ränge',
            sub: close ? `Fast: ${close.def.name} (${fmtInt(Math.floor(close.share * close.def.threshold))}/${fmtInt(close.def.threshold)})` : `${ach?.unlocked.size ?? 0} freigeschaltet`,
          },
        ]}
      />

      <section className="section">
        <h2>Talente</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Kleine Vorteile beim Sammeln und Glück, nie bei XP. Du bekommst einen Punkt je 5 Level und Treffer am Glücksrad.
        </p>
        <div className="card card-row">
          <span>Punkte frei</span>
          <strong className="num" style={{ color: 'var(--lime)' }}>{hero?.left ?? 0} <span className="muted" style={{ fontWeight: 400 }}>von {hero?.earned ?? 0}</span></strong>
        </div>
        {TALENTS.map((t) => {
          const check = canBuyTalent(t, owned, hero?.left ?? 0)
          const req = TALENTS.find((x) => x.id === t.requires)
          return (
            <div key={t.id} className={`card talent ${check === 'owned' ? 'on' : ''}`}>
              <Emblem path={t.path} size={32} color={check === 'owned' ? 'var(--lime)' : 'var(--muted)'} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{t.name}</strong>
                <div className="muted" style={{ fontSize: 13 }}>{t.text}</div>
              </div>
              {check === 'owned' ? (
                <span className="stamp small">Aktiv</span>
              ) : (
                <button
                  className="btn-ghost small"
                  disabled={check !== 'ok'}
                  aria-label={`${t.name} lernen, ${t.cost} ${t.cost === 1 ? 'Punkt' : 'Punkte'}`}
                  onClick={() => void buyTalent(db, t.id)}
                >
                  {check === 'locked' ? `Erst ${req?.name}` : `${t.cost} ${t.cost === 1 ? 'Punkt' : 'Punkte'}`}
                </button>
              )}
            </div>
          )
        })}
        {owned.size > 0 && <button className="btn-ghost" onClick={() => void resetTalents(db)}>Talente kostenlos neu verteilen</button>}
      </section>
    </div>
  )
}
