import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CHEST_ORIGIN, CHESTS, type ChestTier } from '../config/engagement'
import { getExercise } from '../config/exercises'
import { db } from '../db/db'
import { openChestNow, useChests, useLuck, type Opened } from '../db/engagement'
import { useTreasures } from '../db/mine'
import type { ChestRecord, Settings, TreasureRecord } from '../db/types'
import { updateSettings } from '../db/settings'
import { useToday } from '../db/workouts'
import { TREASURE_BY_ID, TREASURE_ODDS, TREASURE_RARITY, type TreasureRarity } from '../config/mine'
import { buzz } from '../lib/haptics'
import { mineSound, warm } from '../lib/mineSound'
import { CHEST_COLOR, ChestArt } from '../ui/mine/ChestArt'
import { ChestShow, lootInfo } from '../ui/mine/ChestShow'
import { preloadChest } from '../ui/mine/chestCanvas'
import { useSale } from '../ui/mine/useSale'

const CHEST_SOUNDS = ['creak', 'charge', 'riser', 'open0', 'open1', 'open2', 'open3'] as const
const TIERS = Object.keys(CHESTS.tiers) as ChestTier[]
const RARITIES = Object.keys(TREASURE_RARITY) as TreasureRarity[]
const pct = (x: number) => `${Math.max(0.1, Math.round(x * 1000) / 10).toLocaleString('de-DE')} %`

function ChestCard({ chest, busy, onOpen }: { chest: ChestRecord; busy: boolean; onOpen: () => void }) {
  const def = CHESTS.tiers[chest.tier]
  const col = CHEST_COLOR[chest.tier]
  return (
    <section className="card chest-card" style={{ '--chest': col.glow } as React.CSSProperties} aria-label={def.name}>
      <div className="eyebrow" style={{ color: col.glow }}>{def.name}</div>
      <div className="chest-art"><ChestArt tier={chest.tier} size={210} /></div>
      <div className="muted" style={{ textAlign: 'center' }}>
        {chest.origin
          ? CHEST_ORIGIN[chest.origin].text
          : `Rekord bei ${getExercise(chest.exerciseId).name}: ${pct(chest.improvement)} über deiner alten Bestleistung`}
      </div>
      <button className="btn-primary" disabled={busy} onClick={onOpen}>Öffnen</button>
    </section>
  )
}

export function ChestsPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const data = useChests()
  const luck = useLuck()
  const today = useToday()
  const { show, play } = useSale(s, today)
  const treasures = useTreasures() ?? []
  const waiting = data?.waiting ?? []
  const opened = data?.opened ?? []
  const [now, setNow] = useState<Opened | null>(null)
  const [busy, setBusy] = useState(false)
  // Klänge schon beim Lesen der Seite vorbereiten, einen nach dem anderen, damit beim Öffnen nichts ruckelt
  const some = waiting.length > 0 || opened.length > 0
  useEffect(() => {
    if (!some) return
    const ids = CHEST_SOUNDS.map((k, i) => window.setTimeout(() => warm(s.sound, [k]), 500 + i * 250))
    return () => ids.forEach(clearTimeout)
  }, [some, s.sound])
  const next = waiting[0]?.tier
  useEffect(() => { if (next) preloadChest(next) }, [next])
  const [replay, setReplay] = useState(false)
  const lock = useRef(false)

  const watch = (chest: ChestRecord, treasure: TreasureRecord) => {
    mineSound(s.sound, 'creak')
    setReplay(true)
    setNow({ chest, loot: chest.loot ?? [], treasure })
  }

  const open = async (chest: ChestRecord) => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      mineSound(s.sound, 'creak') // im Tipp starten, sonst sperrt der Browser den Ton
      buzz(s.haptics, [30, 40, 30])
      const out = await openChestNow(db, chest.id)
      if (out) {
        setReplay(false)
        setNow(out)
      }
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">In jeder steckt ein Schatz</div>
          <h1>Kisten</h1>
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
            {luck.goal - luck.filled === 1 ? 'Noch ein Schritt bis zur garantierten Goldkiste.' : `Noch ${luck.goal - luck.filled} Schritte bis zur garantierten Goldkiste.`}
          </span>
        </section>
      )}

      {s.reduceMotion && (
        <button className="notice violet" onClick={() => void updateSettings({ reduceMotion: false, forceMotion: true })}>
          <span><strong>Animationen sind aus</strong><small>So siehst du beim Öffnen nur das Ergebnis</small></span>
          <span className="reward">Einschalten</span>
        </button>
      )}

      {waiting.length === 0 && (
        <div className="card muted">
          Keine Kiste wartet. Eine neue Bestleistung im geplanten Workout bringt sicher eine, je größer der Sprung, desto besser.
          Manchmal findest du auch einfach so eine beim Abbauen.
        </div>
      )}
      {waiting.map((c) => (
        <ChestCard key={c.id} chest={c} busy={busy} onOpen={() => void open(c)} />
      ))}

      <section className="section">
        <h2>So funktioniert es</h2>
        <div className="card" style={{ display: 'grid', gap: 8 }}>
          {TIERS.map((t) => (
            <div key={t} className="card-row">
              <span style={{ color: CHEST_COLOR[t].glow, fontWeight: 700 }}>{CHESTS.tiers[t].name}</span>
              <span className="muted">
                {CHESTS.tiers[t].from === 0 ? 'ab einem Rekord' : `ab ${Math.round(CHESTS.tiers[t].from * 100)} % mehr`} · {CHESTS.tiers[t].pulls} {CHESTS.tiers[t].pulls === 1 ? 'Fund' : 'Funde'}
              </span>
            </div>
          ))}
          <div className="odds" role="table" aria-label="Chancen auf Schätze">
            <div role="row"><span role="columnheader">Schatz</span>{TIERS.map((t) => <span key={t} role="columnheader" style={{ color: CHEST_COLOR[t].glow }}>{CHESTS.tiers[t].name.replace('kiste', '')}</span>)}</div>
            {RARITIES.map((k) => (
              <div key={k} role="row"><span role="rowheader" style={{ color: TREASURE_RARITY[k].color }}>{TREASURE_RARITY[k].label}</span>{TIERS.map((t) => <span key={t} role="cell" className="num">{TREASURE_ODDS[t][k] ? `${(TREASURE_ODDS[t][k] * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %` : '–'}</span>)}</div>
            ))}
          </div>
          <span className="muted" style={{ fontSize: 13 }}>
            Glücksleiste: Jedes geplante Workout füllt sie um 1, eine Rekord-Kiste um 1 bis 3 mehr. Bei {luck?.goal ?? 15} gibt es eine garantierte Goldkiste, ganz ohne Rekord.
            Mehrtraining füllt sie nicht und nichts davon verfällt.
          </span>
          <span className="muted" style={{ fontSize: 13 }}>
            Dazu gibt es eine Holzkiste für jede Ziel-Etappe und für jeden besiegten Mini-Boss, und eine Goldkiste bei Level 25, 50, 75 und 100. In der Mine findest du ganz selten eine Holzkiste.
          </span>
          <span className="muted" style={{ fontSize: 13 }}>
            Es gibt höchstens eine Rekord-Kiste je geplantem Workout. Der erste Satz einer Übung zählt nicht als Rekord.
            Jede Kiste enthält einen Schatz. Doppelte Schätze bekommen Sterne, wenn du sie behältst. Dazu gibt es Karten-Glanz, Sammelstücke und Freezes, nie XP. Mehrtraining bringt keine Kiste.
          </span>
        </div>
      </section>

      {opened.length > 0 && (
        <section className="section">
          <h2>Schon geöffnet</h2>
          {opened.slice(0, 12).map((c) => {
            const found = treasures.find((t) => t.id === c.id && TREASURE_BY_ID[t.item])
            return (
            <div key={c.id} className="card" style={{ display: 'grid', gap: 4 }}>
              <div className="card-row">
                <strong style={{ color: CHEST_COLOR[c.tier].glow }}>{CHESTS.tiers[c.tier].name}</strong>
                <span className="muted" style={{ fontSize: 13 }}>{c.origin ? CHEST_ORIGIN[c.origin].short : getExercise(c.exerciseId).name}</span>
              </div>
              <span className="muted" style={{ fontSize: 14 }}>
                {[...treasures.filter((t) => t.id === c.id).map((t) => TREASURE_BY_ID[t.item]?.name ?? 'Schatz'), ...(c.loot ?? []).map((l) => lootInfo(l).title)].join(' · ') || 'Leer'}
              </span>
              {found && <button className="btn-ghost" onClick={() => watch(c, found)}>Noch mal ansehen</button>}
            </div>
            )
          })}
        </section>
      )}
      <AnimatePresence>
        {now && (
          <ChestShow
            key={now.chest.id} opened={now} settings={s} today={today} left={replay ? 0 : waiting.length}
            onNext={() => { if (waiting[0]) void open(waiting[0]) }}
            onClose={() => setNow(null)}
            onSold={(sale, item) => { setNow(null); play(sale, item) }}
          />
        )}
      </AnimatePresence>
      {show}
    </div>
  )
}
