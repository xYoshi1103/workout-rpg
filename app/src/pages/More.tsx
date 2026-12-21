import { featureLevel, featureOpen } from '../game/rewards'
import { levelFromXp } from '../game/level'
import type { Profile, Settings } from '../db/types'
import { downloadBackup } from '../ui/DataSection'
import { HubLinks } from '../ui/HubLinks'

export function MorePage({ settings: s, profile }: { settings: Settings; profile: Profile }) {
  const lv = levelFromXp(profile.xp).level
  const seasonOpen = featureOpen('seasons', lv, profile.prestige)
  const last = s.lastBackupAt
    ? new Date(s.lastBackupAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'noch nie'

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Alles andere</div>
          <h1>Mehr</h1>
        </div>
      </header>

      <HubLinks
        label="Mehr"
        items={[
          { to: '/saison', title: 'Saison', sub: seasonOpen ? 'Boss, Quests, Geschichte' : `Startet ab Level ${featureLevel('seasons')}` },
          { to: '/rueckblick', title: 'Rückblicke', sub: 'Woche, Monat, Jahr' },
          { to: '/uebungen', title: 'Übungen und Pläne', sub: 'Bibliothek, Übungen tauschen' },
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
    </div>
  )
}
