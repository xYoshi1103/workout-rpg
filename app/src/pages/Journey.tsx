import { useNavigate } from 'react-router-dom'
import { REGIONS } from '../config/journey'
import type { Profile } from '../db/types'
import { journeyAt } from '../game/journey'
import { levelFromXp } from '../game/level'

export function JourneyPage({ profile }: { profile: Profile }) {
  const nav = useNavigate()
  const lv = levelFromXp(profile.xp).level
  const j = journeyAt(lv, profile.prestige ?? 0)

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Level {lv}</div>
          <h1>Reise</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>
      <p className="muted" style={{ margin: 0 }}>
        Mit jedem Level wanderst du weiter. Jede neue Region gibt einen Dreh am Glücksrad.
      </p>

      <ol className="journey" aria-label="Regionen">
        {REGIONS.map((r, i) => {
          const state = i < j.index ? 'done' : i === j.index ? 'here' : 'ahead'
          return (
            <li key={r.name} className={`journey-stop ${state}`} style={{ '--region': r.color } as React.CSSProperties} aria-current={state === 'here' ? 'step' : undefined}>
              <span className="journey-dot" aria-hidden="true" />
              <div className="card journey-card">
                <div className="card-row">
                  <strong>{state === 'ahead' ? 'Unbekanntes Land' : r.name}</strong>
                  <span className="muted" style={{ fontSize: 12 }}>ab Level {r.level}</span>
                </div>
                {state !== 'ahead' && <span className="muted" style={{ fontSize: 14 }}>{r.text}</span>}
                {state === 'here' && j.next && (
                  <>
                    <div className="bar slim" role="progressbar" aria-valuenow={Math.round(j.share * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Weg zur nächsten Region">
                      <div style={{ width: `${j.share * 100}%`, background: r.color }} />
                    </div>
                    <span className="muted" style={{ fontSize: 13 }}>Noch {j.next.level - lv} Level bis zur nächsten Region.</span>
                  </>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
