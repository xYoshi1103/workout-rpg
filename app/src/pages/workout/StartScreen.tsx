import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { plannedSessionFor, sessionRotation } from '../../game/plan'
import { FREE_SESSION, startWorkout, useWeekFull } from '../../db/workouts'
import type { Settings } from '../../db/types'
import { Choice } from '../../ui/controls'

export function StartScreen({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const today = plannedSessionFor(new Date(), s)
  const rotation = sessionRotation(s)
  const options = [...new Set([...rotation, ...(s.focus === 'gym' ? [] : ['Lauf']), FREE_SESSION])]
  const [session, setSession] = useState(today.session ?? FREE_SESSION)
  const weekFull = useWeekFull()
  const [busy, setBusy] = useState(false)

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">{today.isTrainingDay ? `Heute geplant: ${today.session}` : 'Heute ist Ruhetag'}</div>
          <h1>Workout starten</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav('/')}>✕</button>
      </header>
      {!today.isTrainingDay && (
        <div className="preview">Kein geplanter Trainingstag. Du kannst trotzdem trainieren. Deine Streak bleibt davon unberührt.</div>
      )}
      {weekFull && (
        <div className="preview stall" role="status"><strong>Wochenplan geschafft, heute kein Erz.</strong> Die Mine hat bis Sonntag Pause, ab Montag gibt es wieder Erz. XP bekommst du trotzdem, nur weniger.</div>
      )}
      <section className="section">
        <h2>Einheit</h2>
        <Choice
          label="Einheit"
          cols={2}
          value={session}
          onChange={setSession}
          options={options.map((o) => ({ value: o, label: o }))}
        />
      </section>
      <div className="footer-actions">
        <button
          className="btn-primary"
          disabled={busy}
          onClick={async () => {
            if (busy) return // verhindert doppelte Workouts bei langsamem Speicher
            setBusy(true)
            try {
              await startWorkout(session)
              nav('/workout', { replace: true })
            } finally {
              setBusy(false)
            }
          }}
        >
          {busy ? 'Wird gestartet …' : <>Los geht{'\u2019'}s</>}
        </button>
      </div>
    </div>
  )
}
