import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RANKS } from '../config/balance'
import { FAMILIES, RARITY_COLOR, RARITY_LABEL, type AchievementDef } from '../config/achievements'
import { useMetrics } from '../db/history'
import { db } from '../db/db'
import { useLiveQuery } from 'dexie-react-hooks'
import { achievementProgress, type AchievementProgress } from '../game/achievements'
import { levelFromXp, rankForLevel } from '../game/level'
import type { Profile, Settings } from '../db/types'
import { fmtInt } from '../lib/format'
import { AnimatePresence } from 'framer-motion'
import { BadgeArt, BadgeShow } from '../ui/Badge'
import { RankBadge } from '../ui/RankBadge'
import { Sheet } from '../ui/Sheet'

const secret = (p: AchievementProgress) => !!p.def.hidden && !p.unlocked
const tons = (d: AchievementDef) => d.metric === 'volumeKg'
const amount = (d: AchievementDef, n: number) => (tons(d) ? fmtInt(Math.floor(n / 1000)) : fmtInt(Math.floor(n)))
const progressText = (p: AchievementProgress) => `${amount(p.def, p.value)} von ${amount(p.def, p.def.threshold)}${tons(p.def) ? ' t' : ''}`

export function AchievementsPage({ profile, settings }: { profile: Profile; settings: Settings }) {
  const nav = useNavigate()
  const data = useMetrics()
  const dates = useLiveQuery(async () => new Map((await db.achievements.toArray()).map((a) => [a.id, a.unlockedAt])), [])
  const [open, setOpen] = useState<AchievementProgress | null>(null)
  const level = levelFromXp(profile.xp).level
  const current = rankForLevel(level).index
  const list = data ? achievementProgress(data.metrics, data.unlocked) : []
  const done = list.filter((p) => p.unlocked).length
  const latest = list.filter((p) => p.unlocked).sort((a, b) => (dates?.get(b.def.id) ?? 0) - (dates?.get(a.def.id) ?? 0)).slice(0, 3)
  const rows = [
    ...FAMILIES.map((f) => ({ label: f.label, items: list.filter((p) => p.def.metric === f.metric && !p.def.hidden) })),
    { label: 'Geheim', items: list.filter((p) => p.def.hidden) },
  ].filter((r) => r.items.length > 0)

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Sammlung</div>
          <h1>Abzeichen und Ränge</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>

      <section className="card badge-hero">
        <div className="card-row"><strong className="num">{done} von {list.length}</strong><span className="muted">{latest.length > 0 ? 'Zuletzt verdient' : 'Dein erstes wartet'}</span></div>
        <div className="badge-total"><i style={{ width: `${list.length ? (done / list.length) * 100 : 0}%` }} /></div>
        {latest.length > 0 && (
          <div className="badge-latest">
            {latest.map((p) => <button key={p.def.id} aria-label={`${p.def.name} ansehen`} onClick={() => setOpen(p)}><BadgeArt id={p.def.id} size={104} /></button>)}
          </div>
        )}
      </section>

      {rows.map((row) => {
        const next = row.items.find((p) => !p.unlocked && !secret(p))
        return (
          <section key={row.label} className="badge-family" aria-label={row.label}>
            <h2>{row.label}<span className="num">{row.items.filter((p) => p.unlocked).length} von {row.items.length}</span></h2>
            <div className="badge-row">
              {row.items.map((p) => (
                <button key={p.def.id} className={`badge-tile ${p.unlocked ? '' : 'locked'}`} style={{ '--rarity': RARITY_COLOR[p.def.rarity] } as React.CSSProperties}
                  aria-label={secret(p) ? 'Geheimes Abzeichen' : `${p.def.name}, ${RARITY_LABEL[p.def.rarity]}, ${p.unlocked ? 'verdient' : progressText(p)}`} onClick={() => setOpen(p)}>
                  <BadgeArt id={p.def.id} size={104} share={p.unlocked ? 1 : p === next ? Math.min(p.share, 0.97) : 0} secret={secret(p)} />
                  <span>{secret(p) ? '???' : p.def.name}</span>
                  {p === next && <small>{progressText(p)}</small>}
                </button>
              ))}
            </div>
          </section>
        )
      })}

      <section className="section">
        <h2>Rangstufen</h2>
        <div className="ranks">
          {RANKS.map((r, i) => {
            const state = i < current ? 'done' : i === current ? 'now' : 'locked'
            return (
              <div key={r.title} className={`rank ${state}`} style={{ '--rank': r.color } as React.CSSProperties}>
                <RankBadge rank={i} size={60} />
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

      <AnimatePresence>
        {open?.unlocked && (
          <BadgeShow key={open.def.id} def={open.def} settings={settings} date={new Date(dates?.get(open.def.id) ?? Date.now()).toLocaleDateString('de-DE')} onClose={() => setOpen(null)} />
        )}
      </AnimatePresence>
      <Sheet open={!!open && !open.unlocked} title={open && !secret(open) ? open.def.name : 'Geheimes Abzeichen'} onClose={() => setOpen(null)}>
        {open && (
          <div className="badge-detail" style={{ '--rarity': RARITY_COLOR[open.def.rarity] } as React.CSSProperties}>
            <BadgeArt id={open.def.id} size={190} share={Math.min(open.share, 0.97)} secret={secret(open)} />
            <span className="badge-pill">{RARITY_LABEL[open.def.rarity]}</span>
            {secret(open) ? <p>Wie du es bekommst, bleibt ein Rätsel. Es schaltet eine besondere Farbe frei.</p> : (
              <>
                <p>{open.def.text}</p>
                <div className="badge-total"><i style={{ width: `${open.share * 100}%`, background: 'var(--rarity)' }} /></div>
                <strong className="num">{progressText(open)}</strong>
              </>
            )}
          </div>
        )}
        <button className="btn-ghost" onClick={() => setOpen(null)}>Schließen</button>
      </Sheet>
    </div>
  )
}
