import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { RANKS } from '../config/balance'
import { RARITY_COLOR, RARITY_LABEL, type Rarity } from '../config/achievements'
import { useMetrics } from '../db/history'
import { db } from '../db/db'
import { useLiveQuery } from 'dexie-react-hooks'
import { achievementProgress } from '../game/achievements'
import { levelFromXp, rankForLevel } from '../game/level'
import type { Profile } from '../db/types'
import { fmtInt } from '../lib/format'

const ORDER: Rarity[] = ['legendary', 'epic', 'rare', 'common']
const secret = (p: { def: { hidden?: boolean }; unlocked: boolean }) => !!p.def.hidden && !p.unlocked

export function AchievementsPage({ profile }: { profile: Profile }) {
  const nav = useNavigate()
  const data = useMetrics()
  const dates = useLiveQuery(async () => new Map((await db.achievements.toArray()).map((a) => [a.id, a.unlockedAt])), [])
  const level = levelFromXp(profile.xp).level
  const current = rankForLevel(level).index
  const list = data ? achievementProgress(data.metrics, data.unlocked) : []
  const done = list.filter((p) => p.unlocked).length

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Sammlung</div>
          <h1>Abzeichen und Ränge</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück zum Dashboard" onClick={() => nav('/')}>✕</button>
      </header>

      <button className="btn-ghost" onClick={() => nav('/belohnungen')}>Belohnungen ansehen</button>

      <section className="section">
        <h2>Rangstufen</h2>
        <div className="ranks">
          {RANKS.map((r, i) => {
            const state = i < current ? 'done' : i === current ? 'now' : 'locked'
            return (
              <div key={r.title} className={`rank ${state}`} style={{ '--rank': r.color } as React.CSSProperties}>
                <span className="rank-dot" aria-hidden="true" />
                <div style={{ minWidth: 0 }}>
                  <strong>{r.title}</strong>
                  <div className="muted" style={{ fontSize: 13 }}>
                    {state === 'locked' ? `Ab Level ${r.fromLevel}` : r.blurb}
                  </div>
                </div>
                <span className="muted num" style={{ fontSize: 13 }}>
                  {state === 'now' ? 'Aktuell' : state === 'done' ? 'Erreicht' : `Lv ${r.fromLevel}`}
                </span>
              </div>
            )
          })}
        </div>
      </section>

      <section className="section">
        <h2>Abzeichen · {done} von {list.length}</h2>
        {ORDER.map((rarity) => {
          const items = list.filter((p) => p.def.rarity === rarity)
          return (
            <div key={rarity} className="section">
              <span className="eyebrow" style={{ color: RARITY_COLOR[rarity] }}>{RARITY_LABEL[rarity]}</span>
              <div className="badges">
                {items.map((p, i) => (
                  <motion.div
                    key={p.def.id}
                    className={`badge-card ${p.unlocked ? 'on' : ''}`}
                    style={{ '--rarity': RARITY_COLOR[rarity] } as React.CSSProperties}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i * 0.03, 0.3) }}
                  >
                    <div className="card-row">
                      <strong>{secret(p) ? '???' : p.def.name}</strong>
                      <span aria-label={p.unlocked ? 'Freigeschaltet' : 'Gesperrt'}>{p.unlocked ? '★' : '🔒'}</span>
                    </div>
                    <div className="muted" style={{ fontSize: 13 }}>{secret(p) ? 'Geheimes Abzeichen. Schaltet eine besondere Farbe frei.' : p.def.text}</div>
                    {secret(p) ? null : p.unlocked ? (
                      <div className="muted" style={{ fontSize: 12 }}>
                        {dates?.get(p.def.id) ? new Date(dates.get(p.def.id)!).toLocaleDateString('de-DE') : ''}
                      </div>
                    ) : (
                      <>
                        <div className="bar slim" role="progressbar" aria-valuenow={Math.round(p.share * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${p.def.name}: Fortschritt`}>
                          <div style={{ width: `${p.share * 100}%`, background: 'var(--rarity)' }} />
                        </div>
                        <div className={p.share >= 0.85 ? 'almost' : 'muted'} style={{ fontSize: 12 }}>
                          {fmtInt(Math.floor(p.share * p.def.threshold))} von {fmtInt(p.def.threshold)}
                          {p.share >= 0.85 ? ' · Fast geschafft!' : ''}
                        </div>
                      </>
                    )}
                  </motion.div>
                ))}
              </div>
            </div>
          )
        })}
      </section>
    </div>
  )
}
