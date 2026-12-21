import { useNavigate } from 'react-router-dom'
import type { Settings } from '../db/types'
import { updateSettings } from '../db/settings'
import { DataSection } from '../ui/DataSection'
import { DaysSection, FeelSection, FocusSection, GoalSection, RestSection, SplitSection, UnitsSection } from '../ui/SettingsSections'

export function SettingsPage({ settings }: { settings: Settings }) {
  const nav = useNavigate()
  const p = { s: settings, set: (patch: Partial<Settings>) => void updateSettings(patch) }
  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Einstellungen</div>
          <h1>Dein Training</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück zum Dashboard" onClick={() => nav('/')}>
          ✕
        </button>
      </header>
      <div className="preview">
        Änderungen gelten sofort. Level, XP, Streak und Achievements bleiben erhalten.
      </div>
      <div className="settings-group">
        <FocusSection {...p} />
        <GoalSection {...p} />
        <DaysSection {...p} />
        <SplitSection {...p} />
        <UnitsSection {...p} />
        <RestSection {...p} />
        <FeelSection {...p} />
        <DataSection s={settings} />
      </div>
      <div className="footer-actions">
        <button className="btn-primary" onClick={() => nav('/')}>Fertig</button>
      </div>
    </div>
  )
}
