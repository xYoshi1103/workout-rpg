import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { SPLITS, WEEKDAYS_SHORT } from '../config/defaults'
import { BODY_WEIGHT } from '../config/standards'
import { useProfile } from '../db/settings'
import type { Settings } from '../db/types'
import { levelFromXp } from '../game/level'
import { activeWorld } from '../game/worlds'
import { formatDuration, formatWeight } from '../lib/format'
import { Section } from '../ui/controls'
import { DataSection } from '../ui/DataSection'
import { BodySection, DaysSection, FeelSection, FigureSection, FocusSection, GoalSection, RestSection, SplitSection, UnitsSection } from '../ui/SettingsSections'
import { Sheet } from '../ui/Sheet'
import { useDraftSettings } from '../ui/useDraftSettings'
import { WorldPicker } from '../ui/WorldPicker'

const FOCUS = { gym: 'Studio', run: 'Laufen', both: 'Beides' }
const GOAL = { muscle: 'Muskeln', endurance: 'Ausdauer', maintain: 'Fit bleiben' }

interface Row {
  title: string
  value: string
  content: ReactNode
}

/** Kurze Liste: Jede Zeile zeigt den Stand, die Auswahl öffnet sich unten. */
export function SettingsPage({ settings }: { settings: Settings }) {
  const nav = useNavigate()
  const p = useDraftSettings(settings)
  const s = p.s
  const profile = useProfile()
  const [open, setOpen] = useState<string | null>(null)
  const world = activeWorld(profile?.world, levelFromXp(profile?.xp ?? 0).level, profile?.prestige)
  const sound = [!s.reduceMotion, s.sound, s.haptics].filter(Boolean).length

  const groups: { title: string; rows: Row[] }[] = [
    {
      title: 'Training',
      rows: [
        { title: 'Fokus und Ziel', value: `${FOCUS[s.focus]}, ${GOAL[s.goal]}`, content: <><FocusSection {...p} /><GoalSection {...p} /></> },
        { title: 'Trainingstage', value: s.trainingDays.map((d) => WEEKDAYS_SHORT[d]).join(', '), content: <DaysSection {...p} /> },
        { title: 'Plan', value: s.focus === 'run' ? 'Laufen' : (SPLITS.find((x) => x.id === s.split)?.label ?? ''), content: <SplitSection {...p} /> },
        { title: 'Pausenzeiten', value: formatDuration(s.restSeconds.compound), content: <RestSection {...p} /> },
      ],
    },
    {
      title: 'App',
      rows: [
        { title: 'Aussehen', value: world.name, content: <Section title="Aussehen" hint="Farben der ganzen App. Weitere schaltest du mit deinem Level frei."><WorldPicker /></Section> },
        { title: 'Figur', value: s.figure === 'f' ? 'Weiblich' : 'Männlich', content: <FigureSection {...p} fallback="m" /> },
        { title: 'Einheiten', value: `${s.weightUnit}, ${s.distanceUnit}`, content: <UnitsSection {...p} /> },
        { title: 'Animationen und Sound', value: sound === 3 ? 'An' : sound === 0 ? 'Aus' : 'Teils an', content: <FeelSection {...p} /> },
      ],
    },
    {
      title: 'Daten',
      rows: [
        { title: 'Körpergewicht', value: formatWeight(s.bodyWeightKg ?? BODY_WEIGHT.default, s.weightUnit), content: <BodySection {...p} /> },
        { title: 'Backup', value: s.lastBackupAt ? new Date(s.lastBackupAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) : 'noch nie', content: <DataSection s={s} /> },
      ],
    },
  ]
  const row = groups.flatMap((g) => g.rows).find((r) => r.title === open)

  return (
    <div className="app">
      <header className="header">
        <h1>Einstellungen</h1>
        <button className="icon-btn" aria-label="Zurück zum Dashboard" onClick={() => nav('/')}>✕</button>
      </header>
      {groups.map((g) => (
        <section key={g.title} aria-label={g.title}>
          <div className="set-group">{g.title}</div>
          <div className="hub">
            {g.rows.map((r) => (
              <button key={r.title} className="hub-row set-row" aria-haspopup="dialog" onClick={() => setOpen(r.title)}>
                <strong>{r.title}</strong>
                <span className="set-value">{r.value}</span>
                <span aria-hidden="true" className="hub-chev">›</span>
              </button>
            ))}
          </div>
        </section>
      ))}
      <Sheet open={!!row} title={row?.title ?? ''} onClose={() => setOpen(null)}>
        <div className="set-sheet">{row?.content}</div>
        <button className="btn-primary" onClick={() => setOpen(null)}>Fertig</button>
      </Sheet>
    </div>
  )
}
