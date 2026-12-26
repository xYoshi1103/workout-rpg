import { useNavigate } from 'react-router-dom'
import type { Settings } from '../db/types'
import { useDraftSettings } from '../ui/useDraftSettings'
import { Section } from '../ui/controls'
import { WorldPicker } from '../ui/WorldPicker'
import { DataSection } from '../ui/DataSection'
import { DaysSection, FeelSection, FocusSection, GoalSection, BodySection, RestSection, SplitSection, UnitsSection } from '../ui/SettingsSections'

export function SettingsPage({ settings }: { settings: Settings }) {
  const nav = useNavigate()
  const p = useDraftSettings(settings)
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
        <Section title="Aussehen" hint="Farben der ganzen App. Weitere schaltest du mit deinem Level frei."><WorldPicker /></Section>
        <FocusSection {...p} />
        <GoalSection {...p} />
        <DaysSection {...p} />
        <SplitSection {...p} />
        <UnitsSection {...p} />
        <BodySection {...p} />
        <RestSection {...p} />
        <FeelSection {...p} />
        <DataSection s={p.s} />
      </div>
      <div className="footer-actions">
        <button className="btn-primary" onClick={() => nav('/')}>Fertig</button>
      </div>
    </div>
  )
}
