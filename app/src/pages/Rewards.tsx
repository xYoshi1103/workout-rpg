import { useNavigate } from 'react-router-dom'
import { RANKS, STREAK } from '../config/balance'
import { FEATURE_UNLOCKS, FREEZE_REWARDS, THEMES } from '../config/rewards'
import { updateLook, useUnlockedIds } from '../db/settings'
import type { Profile } from '../db/types'
import { levelFromXp } from '../game/level'
import { activeTheme, availableTitles, bonusFreezes, currentTitle, isUnlocked, rewardState, unlockText } from '../game/rewards'

export function RewardsPage({ profile }: { profile: Profile }) {
  const nav = useNavigate()
  const ids = useUnlockedIds()
  const level = levelFromXp(profile.xp).level
  const state = rewardState(level, ids ?? new Set())
  const theme = activeTheme(profile.theme, state)
  const titles = availableTitles(state)
  const title = currentTitle(profile.title, level, state)
  const bonus = bonusFreezes(state.rank)
  const visible = THEMES.filter((t) => !t.secret || isUnlocked(t.unlock, state))
  const secretLeft = THEMES.length - visible.length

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
        <h2>Farbthema</h2>
        <p className="muted" style={{ marginTop: 0 }}>Färbt Buttons, Balken und Akzente. Neue Farben kommen mit höheren Rängen.</p>
        <div className="themes" role="radiogroup" aria-label="Farbthema">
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
                onClick={() => void updateLook({ theme: t.id, title: profile.title })}
              >
                <span className="swatch" aria-hidden="true" />
                <strong>{t.name}</strong>
                <span className="muted" style={{ fontSize: 12 }}>{open ? (theme.id === t.id ? 'Aktiv' : 'Freigeschaltet') : unlockText(t)}</span>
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
        <h2>Titel</h2>
        <p className="muted" style={{ marginTop: 0 }}>Aktuell: <strong style={{ color: 'var(--text)' }}>{title}</strong>. Der Titel steht oben auf deinem Dashboard.</p>
        <div className="title-list" role="radiogroup" aria-label="Titel">
          {titles.map((t) => (
            <button
              key={t.id}
              role="radio"
              aria-checked={title === t.label}
              className="title-chip"
              onClick={() => void updateLook({ title: t.id, theme: profile.theme })}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="muted" style={{ fontSize: 13 }}>Weitere Titel schaltest du mit Rängen und seltenen Abzeichen frei.</p>
      </section>

      <section className="section">
        <h2>Streak-Freezes</h2>
        <div className="card">
          <div className="perk">
            <div>
              <strong>Dein Vorrat: bis zu {STREAK.maxFreezes + bonus}</strong>
              <div className="muted" style={{ fontSize: 13 }}>
                Ein Freeze fängt eine verpasste Einheit ab. Du startest mit {STREAK.startFreezes + bonus}.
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
          {FEATURE_UNLOCKS.map((f) => (
            <div key={f.id} className={`perk ${level >= f.level ? '' : 'locked'}`}>
              <div style={{ minWidth: 0 }}>
                <strong>{f.name}</strong>
                <div className="muted" style={{ fontSize: 13 }}>{f.text}</div>
              </div>
              <span className="muted num" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
                {level < f.level ? `Level ${f.level}` : f.live ? 'Freigeschaltet' : 'Kommt bald'}
              </span>
            </div>
          ))}
        </div>
        <p className="muted" style={{ fontSize: 13 }}>Funktionen, die noch „Kommt bald“ zeigen, folgen in den nächsten Phasen und sind dann ab dem genannten Level nutzbar.</p>
      </section>
    </div>
  )
}
