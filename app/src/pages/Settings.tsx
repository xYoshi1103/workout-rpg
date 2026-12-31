import { useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProfile } from '../db/settings'
import type { Settings } from '../db/types'
import { activeWorld } from '../game/worlds'
import { formatDuration } from '../lib/format'
import { Section } from '../ui/controls'
import { DataSection } from '../ui/DataSection'
import { FeelSection, FigureSection, GoalSection, RestSection, UnitsSection } from '../ui/SettingsSections'
import { Sheet } from '../ui/Sheet'
import { useDraftSettings } from '../ui/useDraftSettings'
import { Icon } from '../ui/Icon'
import { TestMenu } from '../ui/TestMenu'
import { WorldPicker } from '../ui/WorldPicker'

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
  /** Sieben schnelle Tipps auf die Überschrift öffnen das Testmenü */
  const [test, setTest] = useState(false)
  const taps = useRef<number[]>([])
  const tap = () => {
    taps.current = [...taps.current.filter((t) => Date.now() - t < 3000), Date.now()]
    if (taps.current.length < 7) return
    taps.current = []
    setTest(true)
  }
  const world = activeWorld(profile?.world)
  const sound = [!s.reduceMotion, s.sound, s.haptics].filter(Boolean).length

  const groups: { title: string; rows: Row[] }[] = [
    {
      title: 'App',
      rows: [
        { title: 'Aussehen', value: world.name, content: <Section title="Aussehen" hint="Farben der ganzen App."><WorldPicker /></Section> },
        { title: 'Figur', value: s.figure === 'f' ? 'Weiblich' : 'Männlich', content: <FigureSection {...p} fallback="m" /> },
        { title: 'Einheiten', value: `${s.weightUnit}, ${s.distanceUnit}`, content: <UnitsSection {...p} /> },
        { title: 'Animationen und Sound', value: sound === 3 ? 'An' : sound === 0 ? 'Aus' : 'Teils an', content: <FeelSection {...p} /> },
      ],
    },
    {
      title: 'Freies Training',
      rows: [
        { title: 'Ziel', value: GOAL[s.goal], content: <GoalSection {...p} /> },
        { title: 'Pausenzeiten', value: formatDuration(s.restSeconds.compound), content: <RestSection {...p} /> },
      ],
    },
    {
      title: 'Daten',
      rows: [
        { title: 'Sicherung', value: s.lastBackupAt ? new Date(s.lastBackupAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) : 'noch nie', content: <DataSection s={s} /> },
      ],
    },
  ]
  const row = groups.flatMap((g) => g.rows).find((r) => r.title === open)

  return (
    <div className="app">
      <header className="tr-top">
        <button type="button" className="icon-plain" aria-label="Zurück" onClick={() => nav('/')}><Icon name="back" /></button>
        <h2 onClick={tap}>Einstellungen</h2>
        <span className="icon-plain" aria-hidden="true" />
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
      <TestMenu open={test} onClose={() => setTest(false)} />
    </div>
  )
}
