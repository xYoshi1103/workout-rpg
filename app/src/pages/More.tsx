import { useRef, useState } from 'react'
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
          <div className="eyebrow">Alles andere</div>
          <h1>Mehr</h1>
        </div>
      </header>

      <HubLinks
        label="Mehr"
        items={[
          { to: '/saison', title: 'Saison', sub: seasonOpen ? 'Boss, Quests, Geschichte' : `Startet ab Level ${featureLevel('seasons')}` },
          { to: '/rueckblick', title: 'Rückblicke', sub: 'Woche, Monat, Jahr' },
          { to: '/uebungen', title: 'Übungen und Pläne', sub: 'Plan erstellen, Sätze, Übungen tauschen' },
          { to: '/einstellungen', title: 'Einstellungen', sub: 'Training, Einheiten, Gefühl, Daten' },
        ]}
      />

      <section className="card card-row">
        <span>
          <strong>Backup</strong>
          <div className="muted" style={{ fontSize: 13 }}>Zuletzt: {last}</div>
        </span>
        <button className="btn-ghost small" onClick={() => void downloadBackup()}>Sichern</button>
      </section>
      <TestMenu open={test} onClose={() => setTest(false)} />
    </div>
  )
}
