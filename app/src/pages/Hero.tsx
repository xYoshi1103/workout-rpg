import { useNavigate } from 'react-router-dom'
import { GEAR, GEAR_SLOTS } from '../config/rewards'
import { TALENTS } from '../config/talents'
import { db } from '../db/db'
import { buyTalent, equipGear, resetTalents, useHero, useSpins } from '../db/engagement'
import { useMetrics } from '../db/history'
import { almostThere } from '../game/achievements'
import { journeyAt } from '../game/journey'
import { levelFromXp } from '../game/level'
import { fmtInt } from '../lib/format'
import { HubLinks } from '../ui/HubLinks'
import { useRewardState } from '../db/settings'
import type { Profile } from '../db/types'
import { canBuyTalent, equippedGear } from '../game/hero'
import { Emblem } from '../ui/Emblem'

const TIER = ['', 'Gewöhnlich', 'Selten', 'Legendär']
const TIER_COLOR = ['', 'var(--muted)', 'var(--cyan)', 'var(--orange)']

export function HeroPage({ profile }: { profile: Profile }) {
  const nav = useNavigate()
  const hero = useHero()
  const spinsOpen = useSpins()?.open ?? 0
  const ach = useMetrics()
  const close = ach ? almostThere(ach.metrics, ach.unlocked) : null
  const lv = levelFromXp(profile.xp).level
  const journey = journeyAt(lv, profile.prestige)
  const { items } = useRewardState(profile)
  const worn = equippedGear(items, profile.gear)
  const owned = hero?.talents ?? new Set<string>()
  const owns = GEAR.filter((g) => items.has(`gear:${g.id}`)).length

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Dein Charakter</div>
          <h1>Held</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>

      <HubLinks
        label="Held"
        items={[
          { to: '/gluecksrad', title: 'Glücksrad', sub: spinsOpen > 0 ? `${spinsOpen} ${spinsOpen === 1 ? 'Dreh wartet' : 'Drehs warten'}` : 'Drehs durch Plan und Ziele', hot: spinsOpen > 0 },
          { to: '/reise', title: 'Reise', sub: `${journey.region.name} · Level ${lv}` },
          { to: '/belohnungen', title: 'Belohnungen', sub: 'Farben, Embleme, Titel' },
          {
            to: '/erfolge',
            title: 'Abzeichen und Ränge',
            sub: close ? `Fast: ${close.def.name} (${fmtInt(Math.floor(close.share * close.def.threshold))}/${fmtInt(close.def.threshold)})` : `${ach?.unlocked.size ?? 0} freigeschaltet`,
          },
        ]}
      />

      <section className="section">
        <h2>Ausrüstung <span className="muted" style={{ fontSize: 14 }}>{owns} von {GEAR.length}</span></h2>
        <p className="muted" style={{ marginTop: 0 }}>Reine Optik. Du findest Stücke am Glücksrad, bei Saison-Stufen und als Überraschung nach Workouts.</p>
        <div className="gear-grid">
          {GEAR_SLOTS.map((slot) => {
            const g = worn[slot.id]
            const mine = GEAR.filter((x) => x.slot === slot.id && items.has(`gear:${x.id}`))
            return (
              <div key={slot.id} className="card gear-slot">
                <span className="muted" style={{ fontSize: 12 }}>{slot.name}</span>
                {g ? <Emblem path={g.path} size={40} color={TIER_COLOR[g.tier]} /> : <span className="gear-empty" aria-hidden="true">?</span>}
                <strong style={{ fontSize: 14 }}>{g ? g.name : 'Noch leer'}</strong>
                {g && <span style={{ fontSize: 12, color: TIER_COLOR[g.tier] }}>{TIER[g.tier]}</span>}
                {mine.length > 1 && (
                  <div className="title-list" role="radiogroup" aria-label={`${slot.name} wählen`}>
                    {mine.map((x) => (
                      <button key={x.id} role="radio" aria-checked={g?.id === x.id} className="chip" onClick={() => void equipGear(db, slot.id, x.id)}>
                        {x.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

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
