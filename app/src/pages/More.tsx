import { useRef, useState } from 'react'
import { BACKUP_REMINDER_DAYS } from '../config/balance'
import { backupDue } from '../db/backup'
import { useWorkoutCount } from '../db/workouts'
import { featureLevel, featureOpen } from '../game/rewards'
import { levelFromXp } from '../game/level'
import type { Profile, Settings } from '../db/types'
import { downloadBackup } from '../ui/DataSection'
import { HubLinks } from '../ui/HubLinks'
import { TestMenu } from '../ui/TestMenu'

/** So oft schnell auf die Überschrift tippen öffnet das Testmenü */
const SECRET_TAPS = 7

export function MorePage({ settings: s, profile }: { settings: Settings; profile: Profile }) {
  const lv = levelFromXp(profile.xp).level
  const seasonOpen = featureOpen('seasons', lv, profile.prestige)
  const last = s.lastBackupAt
    ? new Date(s.lastBackupAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'noch nie'

  const workouts = useWorkoutCount()
  const due = backupDue(s.lastBackupAt, (workouts ?? 0) > 0, BACKUP_REMINDER_DAYS)

  const taps = useRef({ n: 0, at: 0 })
  const [test, setTest] = useState(false)
  const tap = () => {
    const now = Date.now()
    taps.current = { n: now - taps.current.at < 800 ? taps.current.n + 1 : 1, at: now }
    if (taps.current.n < SECRET_TAPS) return
    taps.current.n = 0
    setTest(true)
  }

  return (
    <div className="app">
      <header className="header">
        <div onClick={tap} style={{ userSelect: 'none', WebkitUserSelect: 'none', touchAction: 'manipulation' }}>
          <h1>Mehr</h1>
        </div>
      </header>

      <section aria-label="Training">
        <div className="set-group">Training</div>
        <HubLinks
          label="Training"
          items={[
            { to: '/uebungen', title: 'Übungen und Pläne', sub: 'Plan erstellen, Sätze, Übungen tauschen' },
            { to: '/rueckblick', title: 'Rückblicke', sub: 'Woche, Monat, Jahr' },
          ]}
        />
      </section>

      <section aria-label="Spiel">
        <div className="set-group">Spiel</div>
        <HubLinks
          label="Spiel"
          items={[
            { to: '/belohnungen', title: 'Belohnungen', sub: 'Kisten, Schätze, Abzeichen, Sammlung' },
            { to: '/saison', title: 'Saison', sub: seasonOpen ? 'Boss, Quests, Geschichte' : `Startet ab Level ${featureLevel('seasons')}` },
          ]}
        />
      </section>

      <section aria-label="App">
        <div className="set-group">App</div>
        <HubLinks label="App" items={[{ to: '/einstellungen', title: 'Einstellungen', sub: 'Training, Aussehen, Einheiten, Daten' }]} />
      </section>

      <section className="card card-row">
        <span>
          <strong>Backup</strong>
          <div className="muted" style={{ fontSize: 13, color: due ? 'var(--lime)' : undefined }}>{due ? 'Zeit zum Sichern · ' : ''}Zuletzt: {last}</div>
        </span>
        <button className="btn-ghost small" onClick={() => void downloadBackup()}>Sichern</button>
      </section>
      <TestMenu open={test} onClose={() => setTest(false)} />
    </div>
  )
}
