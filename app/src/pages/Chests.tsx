import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CHEST_ORIGIN, CHESTS, type ChestTier } from '../config/engagement'
import { getExercise } from '../config/exercises'

import { db } from '../db/db'
import { openChestNow, useChests, useLuck } from '../db/engagement'
import type { ChestRecord, Settings } from '../db/types'
import { describeItem } from '../game/rewards'
import { buzz } from '../lib/haptics'
import { playSound } from '../lib/sound'

export const CHEST_COLOR: Record<ChestTier, { main: string; dark: string; glow: string }> = {
  wood: { main: '#c98f55', dark: '#6b4423', glow: '#ff8a3d' },
  silver: { main: '#dbe4f5', dark: '#6f7a96', glow: '#22d3ee' },
  gold: { main: '#ffd84d', dark: '#9a6a05', glow: '#ffd84d' },
}

/** Gezeichnete Truhe. `open` hebt den Deckel. */
export function ChestArt({ tier, open, size = 132 }: { tier: ChestTier; open: boolean; size?: number }) {
  const c = CHEST_COLOR[tier]
  return (
    <svg width={size} height={size * 0.82} viewBox="0 0 120 98" aria-hidden="true">
      <defs>
        <linearGradient id={`cb-${tier}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.main} />
          <stop offset="1" stopColor={c.dark} />
        </linearGradient>
      </defs>
      <rect x="10" y="44" width="100" height="48" rx="8" fill={`url(#cb-${tier})`} stroke="#0b0d1a" strokeWidth="3" />
      <rect x="10" y="60" width="100" height="7" fill="#0b0d1a" opacity="0.25" />
      <rect x="54" y="52" width="12" height="18" rx="3" fill="#0b0d1a" opacity="0.75" />
      <motion.g animate={{ rotate: open ? -62 : 0, y: open ? -4 : 0 }} style={{ transformBox: 'view-box', transformOrigin: '12px 46px' }} transition={{ type: 'spring', stiffness: 160, damping: 14 }}>
        <path d="M10 46V34a24 24 0 0 1 24-24h52a24 24 0 0 1 24 24v12z" fill={`url(#cb-${tier})`} stroke="#0b0d1a" strokeWidth="3" />
        <rect x="10" y="38" width="100" height="8" fill="#0b0d1a" opacity="0.25" />
      </motion.g>
      {open && <rect x="14" y="44" width="92" height="6" fill={c.glow} opacity="0.85" />}
    </svg>
  )
}

export function lootInfo(item: string): { title: string; text: string; color: string } {
  if (item === 'freeze') return { title: 'Gratis-Freeze', text: 'Fängt eine verpasste Einheit ab.', color: 'var(--orange)' }
  if (item.startsWith('shine:')) {
    return { title: `Glanz: ${getExercise(item.slice(6)).name}`, text: 'Diese Karte glänzt jetzt.', color: 'var(--cyan)' }
  }
  const d = describeItem(item)
  return { title: d.name, text: d.kind, color: 'var(--violet)' }
}

const pct = (x: number) => `${Math.max(0.1, Math.round(x * 1000) / 10).toLocaleString('de-DE')} %`

function ChestCard({ chest, s, onStart }: { chest: ChestRecord; s: Settings; onStart: (c: ChestRecord) => void }) {
  const [loot, setLoot] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const def = CHESTS.tiers[chest.tier]
  const col = CHEST_COLOR[chest.tier]

  const open = async () => {
    if (busy) return
    setBusy(true)
    onStart(chest) // bleibt sichtbar, auch wenn sie in der Datenbank schon als geöffnet gilt
    buzz(s.haptics, [30, 40, 30])
    const out = await openChestNow(db, chest.id)
    // kurze Spannung, dann der Deckel
    await new Promise((r) => setTimeout(r, s.reduceMotion ? 0 : 650))
    setLoot(out?.loot ?? [])
    buzz(s.haptics, [40, 40, 90])
    playSound(s.sound, 'record')
  }

  return (
    <motion.section
      className="card chest-card"
      style={{ '--chest': col.glow } as React.CSSProperties}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      aria-label={def.name}
    >
      <div className="eyebrow" style={{ color: col.glow }}>{def.name}</div>
      <motion.div
        className="chest-art"
        animate={busy && !loot ? { rotate: [0, -6, 6, -6, 6, 0], scale: [1, 1.05, 1] } : undefined}
        transition={{ duration: 0.6 }}
      >
        <ChestArt tier={chest.tier} open={!!loot} />
      </motion.div>
      <div className="muted" style={{ textAlign: 'center' }}>
        {chest.origin
          ? CHEST_ORIGIN[chest.origin].text
          : `Rekord bei ${getExercise(chest.exerciseId).name}: ${pct(chest.improvement)} über deiner alten Bestleistung`}
      </div>

      {!loot ? (
        <button className="btn-primary" disabled={busy} onClick={() => void open()}>
          {busy ? 'Öffnet …' : 'Öffnen'}
        </button>
      ) : (
        <div className="loot" role="status" aria-label="Inhalt der Truhe">
          {loot.length === 0 && <div className="muted" style={{ textAlign: 'center' }}>Leer. Du hast schon alles, was drin sein könnte.</div>}
          <AnimatePresence>
            {loot.map((item, i) => {
              const info = lootInfo(item)
              return (
                <motion.div
                  key={item + i}
                  className="loot-item"
                  style={{ '--c': info.color } as React.CSSProperties}
                  initial={{ opacity: 0, scale: 0.6, y: 14 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ delay: s.reduceMotion ? 0 : 0.25 + i * 0.35, type: 'spring', stiffness: 260, damping: 18 }}
                >
                  <strong>{info.title}</strong>
                  <span className="muted" style={{ fontSize: 13 }}>{info.text}</span>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}
    </motion.section>
  )
}

export function ChestsPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const data = useChests()
  const luck = useLuck()
  const [revealing, setRevealing] = useState<ChestRecord[]>([])
  const mine = new Set(revealing.map((c) => c.id))
  const waiting = [...(data?.waiting ?? []).filter((c) => !mine.has(c.id)), ...revealing]
    .sort((a, b) => a.earnedAt - b.earnedAt)
  const opened = (data?.opened ?? []).filter((c) => !mine.has(c.id))

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Für echte Rekorde</div>
          <h1>Truhen</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>

      {luck && (
        <section className="card luck" aria-label="Glücksleiste">
          <div className="card-row">
            <div className="eyebrow">Glücksleiste</div>
            <span className="num">{luck.filled} / {luck.goal}</span>
          </div>
          <div
            className="luck-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={luck.goal}
            aria-valuenow={luck.filled}
            aria-label="Glücksleiste"
          >
            <motion.span className="luck-fill" initial={false} animate={{ width: `${(luck.filled / luck.goal) * 100}%` }} transition={{ duration: s.reduceMotion ? 0 : 0.6 }} />
          </div>
          <span className="muted" style={{ fontSize: 14 }}>
            {luck.goal - luck.filled === 1 ? 'Noch ein Schritt bis zur garantierten Goldtruhe.' : `Noch ${luck.goal - luck.filled} Schritte bis zur garantierten Goldtruhe.`}
          </span>
        </section>
      )}

      {waiting.length === 0 && (
        <div className="card muted">
          Keine Truhe wartet. Stelle in einem geplanten Workout eine neue Bestleistung auf, dann bekommst du eine.
          Je größer der Sprung, desto besser die Truhe.
        </div>
      )}
      {waiting.map((c) => (
        <ChestCard key={c.id} chest={c} s={s} onStart={(x) => setRevealing((r) => (r.some((y) => y.id === x.id) ? r : [...r, x]))} />
      ))}

      <section className="section">
        <h2>So funktioniert es</h2>
        <div className="card" style={{ display: 'grid', gap: 8 }}>
          {(Object.keys(CHESTS.tiers) as ChestTier[]).map((t) => (
            <div key={t} className="card-row">
              <span style={{ color: CHEST_COLOR[t].glow, fontWeight: 700 }}>{CHESTS.tiers[t].name}</span>
              <span className="muted">
                {CHESTS.tiers[t].from === 0 ? 'ab einem Rekord' : `ab ${Math.round(CHESTS.tiers[t].from * 100)} % mehr`} · {CHESTS.tiers[t].pulls} {CHESTS.tiers[t].pulls === 1 ? 'Fund' : 'Funde'}
              </span>
            </div>
          ))}
          <span className="muted" style={{ fontSize: 13 }}>
            Glücksleiste: Jedes geplante Workout füllt sie um 1, eine Rekord-Truhe um 1 bis 3 mehr. Bei {luck?.goal ?? 10} gibt es eine garantierte Goldtruhe, ganz ohne Rekord.
            Mehrtraining füllt sie nicht und nichts davon verfällt.
          </span>
          <span className="muted" style={{ fontSize: 13 }}>
            Dazu gibt es eine Holztruhe für jede Ziel-Etappe und für jeden besiegten Mini-Boss, und eine Goldtruhe bei Level 25, 50, 75 und 100. Im Run bringen Kombos und der Abschluss weitere Truhen.
          </span>
          <span className="muted" style={{ fontSize: 13 }}>
            Es gibt höchstens eine Rekord-Truhe je geplantem Workout. Der erste Satz einer Übung zählt nicht als Rekord.
            Funde sind Karten-Glanz, Sammelstücke und Freezes, nie XP. Mehrtraining bringt keine Truhe.
          </span>
        </div>
      </section>

      {opened.length > 0 && (
        <section className="section">
          <h2>Schon geöffnet</h2>
          {opened.slice(0, 12).map((c) => (
            <div key={c.id} className="card" style={{ display: 'grid', gap: 4 }}>
              <div className="card-row">
                <strong style={{ color: CHEST_COLOR[c.tier].glow }}>{CHESTS.tiers[c.tier].name}</strong>
                <span className="muted" style={{ fontSize: 13 }}>{c.origin ? CHEST_ORIGIN[c.origin].short : getExercise(c.exerciseId).name}</span>
              </div>
              <span className="muted" style={{ fontSize: 14 }}>
                {(c.loot ?? []).length ? (c.loot ?? []).map((l) => lootInfo(l).title).join(' · ') : 'Leer'}
              </span>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
