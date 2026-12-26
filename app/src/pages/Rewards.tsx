import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PRESTIGE, RANKS, STREAK, prestigeMultiplier } from '../config/balance'
import { EFFECTS, EMBLEMS, FEATURE_UNLOCKS, FREEZE_REWARDS, THEMES } from '../config/rewards'
import { db } from '../db/db'
import { startPrestige } from '../db/progress'
import { updateLook, useRewardState } from '../db/settings'
import type { Profile } from '../db/types'
import { levelFromXp } from '../game/level'
import {
  activeEffect, activeEmblem, activeTheme, availableTitles, bonusFreezes, currentTitle, featureOpen, isUnlocked, unlockText,
} from '../game/rewards'
import { fmtInt } from '../lib/format'
import { Emblem } from '../ui/Emblem'
import { Sheet } from '../ui/Sheet'
import { WorldPicker } from '../ui/WorldPicker'

const percent = (prestige: number) => Math.round((prestigeMultiplier(prestige) - 1) * 100)

export function RewardsPage({ profile }: { profile: Profile }) {
  const nav = useNavigate()
  const [ask, setAsk] = useState(false)
  const lv = levelFromXp(profile.xp)
  const prestige = profile.prestige ?? 0
  const state = useRewardState(profile)
  const theme = activeTheme(profile.theme, state)
  const emblem = activeEmblem(profile.emblem, state)
  const effect = activeEffect(profile.effect, state)
  const titles = availableTitles(state)
  const title = currentTitle(profile.title, lv.level, state)
  const bonus = bonusFreezes(state.rank)
  const visible = THEMES.filter((t) => !t.secret || isUnlocked(t.unlock, state))
  const secretLeft = THEMES.length - visible.length
  const status = (open: boolean, active: boolean, d: Parameters<typeof unlockText>[0]) => (
    <span className="muted" style={{ fontSize: 12 }}>{open ? (active ? 'Aktiv' : 'Freigeschaltet') : unlockText(d)}</span>
  )

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Freigespielt</div>
          <h1>Belohnungen</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>

      <section className="section">
        <h2>Farbwelt</h2>
        <p className="muted" style={{ marginTop: 0 }}>Hintergrund, Karten und Figur in der ganzen App.</p>
        <WorldPicker />
      </section>

      <section className="section">
        <h2>Knopffarbe</h2>
        <p className="muted" style={{ marginTop: 0 }}>Färbt Knöpfe, Balken und Akzente, in jeder Farbwelt. Neue Farben kommen mit Rängen, Saisons und Funden.</p>
        <div className="themes" role="radiogroup" aria-label="Knopffarbe">
          {visible.map((t) => {
            const open = isUnlocked(t.unlock, state)
            return (
              <button
                key={t.id}
                role="radio"
                aria-checked={theme.id === t.id}
                disabled={!open}
                className="theme-card"
                style={{ '--swatch': t.color } as React.CSSProperties}
                onClick={() => void updateLook({ theme: t.id })}
              >
                <span className="swatch" aria-hidden="true" />
                <strong>{t.name}</strong>
                {status(open, theme.id === t.id, t)}
              </button>
            )
          })}
        </div>
        {secretLeft > 0 && (
          <p className="muted" style={{ fontSize: 13 }}>
            Noch {secretLeft} geheime {secretLeft === 1 ? 'Farbe' : 'Farben'} zu entdecken. Hinweis: Manches hängt davon ab, wann du trainierst.
          </p>
        )}
      </section>

      <section className="section">
        <h2>Emblem</h2>
        <p className="muted" style={{ marginTop: 0 }}>Dein Zeichen im Level-Ring auf dem Dashboard.</p>
        <div className="themes" role="radiogroup" aria-label="Emblem">
          {EMBLEMS.map((e) => {
            const open = isUnlocked(e.unlock, state)
            return (
              <button
                key={e.id}
                role="radio"
                aria-checked={emblem.id === e.id}
                disabled={!open}
                className="theme-card"
                style={{ '--swatch': 'var(--lime)' } as React.CSSProperties}
                onClick={() => void updateLook({ emblem: e.id })}
              >
                <Emblem path={e.path} color={open ? 'var(--lime)' : 'var(--muted)'} />
                <strong>{e.name}</strong>
                {status(open, emblem.id === e.id, e)}
              </button>
            )
          })}
        </div>
      </section>

      <section className="section">
        <h2>Konfetti</h2>
        <p className="muted" style={{ marginTop: 0 }}>Fliegt bei Rekorden und Level-Ups.</p>
        <div className="themes" role="radiogroup" aria-label="Konfetti">
          {EFFECTS.map((e) => {
            const open = isUnlocked(e.unlock, state)
            return (
              <button
                key={e.id}
                role="radio"
                aria-checked={effect.id === e.id}
                disabled={!open}
                className="theme-card"
                style={{ '--swatch': e.colors[0] } as React.CSSProperties}
                onClick={() => void updateLook({ effect: e.id })}
              >
                <span className="dots" aria-hidden="true">{e.colors.slice(0, 4).map((c) => <i key={c} style={{ background: c }} />)}</span>
                <strong>{e.name}</strong>
                {status(open, effect.id === e.id, e)}
              </button>
            )
          })}
        </div>
      </section>

      <section className="section">
        <h2>Titel</h2>
        <p className="muted" style={{ marginTop: 0 }}>Aktuell: <strong style={{ color: 'var(--text)' }}>{title}</strong>. Der Titel steht oben auf deinem Dashboard.</p>
        <div className="title-list" role="radiogroup" aria-label="Titel">
          {titles.map((t) => (
            <button
              key={t.id}
              role="radio"
              aria-checked={title === t.label}
              className="title-chip"
              onClick={() => void updateLook({ title: t.id })}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="muted" style={{ fontSize: 13 }}>Weitere Titel schaltest du mit Rängen, seltenen Abzeichen, Saisons und Funden frei.</p>
      </section>

      <section className="section">
        <h2>Streak-Freezes</h2>
        <div className="card">
          <div className="perk">
            <div>
              <strong>Dein Vorrat: bis zu {STREAK.maxFreezes + bonus}</strong>
              <div className="muted" style={{ fontSize: 13 }}>
                Ein Freeze fängt eine verpasste Einheit ab. Du startest mit {STREAK.startFreezes + bonus}. Gefundene Freezes kommen obendrauf.
              </div>
            </div>
          </div>
          {FREEZE_REWARDS.map((f) => (
            <div key={f.rank} className={`perk ${state.rank >= f.rank ? '' : 'locked'}`}>
              <span>+1 Freeze-Platz</span>
              <span className="muted" style={{ fontSize: 13 }}>
                {state.rank >= f.rank ? 'Freigeschaltet' : `Ab Rang ${RANKS[f.rank].title}`}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2>Funktionen</h2>
        <div className="card">
          {FEATURE_UNLOCKS.map((f) => {
            const open = f.id === 'prestige' ? lv.isMax || prestige > 0 : featureOpen(f.id, lv.level, prestige)
            return (
              <div key={f.id} className={`perk ${open ? '' : 'locked'}`}>
                <div style={{ minWidth: 0 }}>
                  <strong>{f.name}</strong>
                  <div className="muted" style={{ fontSize: 13 }}>{f.text}</div>
                </div>
                <span className="muted num" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{open ? 'Freigeschaltet' : `Level ${f.level}`}</span>
              </div>
            )
          })}
        </div>
      </section>

      <section className="section">
        <h2>Prestige{prestige > 0 ? ` ${prestige}` : ''}</h2>
        <div className="card section">
          <span className="muted" style={{ fontSize: 14 }}>
            Ab Level 100 kannst du freiwillig neu starten. Jede Stufe gibt dauerhaft +{Math.round(PRESTIGE.xpBonusPerStage * 100)} % Trainings-XP
            (bis +{percent(PRESTIGE.maxBonusStages)} %) und einen eigenen Titel. Nur Level und XP beginnen neu, alles andere bleibt.
          </span>
          {prestige > 0 && <strong>Dein Bonus: +{percent(prestige)} % Trainings-XP</strong>}
          {lv.isMax && <button className="btn-primary" onClick={() => setAsk(true)}>Prestige starten</button>}
        </div>
      </section>

      <Sheet open={ask} title={`Prestige ${prestige + 1} starten?`} onClose={() => setAsk(false)}>
        <p style={{ margin: 0 }}>Dein Level geht zurück auf {levelFromXp(lv.xpInto).level}. Das lässt sich nicht rückgängig machen.</p>
        <ul className="muted" style={{ margin: 0, paddingLeft: 20 }}>
          <li>Bleibt: Workouts, Rekorde, Stats, Streak, Abzeichen, Farben, Titel und alle Funktionen</li>
          <li>Neu: +{percent(prestige + 1)} % Trainings-XP, dauerhaft</li>
          <li>Übertrag: {fmtInt(lv.xpInto)} XP, die du über Level 100 hinaus gesammelt hast</li>
        </ul>
        <button
          className="btn-primary"
          onClick={async () => {
            setAsk(false)
            if (await startPrestige(db)) nav('/')
          }}
        >
          Neu starten
        </button>
        <button className="btn-ghost" onClick={() => setAsk(false)}>Noch nicht</button>
      </Sheet>
    </div>
  )
}
