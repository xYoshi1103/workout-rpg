import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { plannedSessionFor, sessionRotation } from '../../game/plan'
import { usePlans } from '../../db/library'
import { planMinutes } from '../../game/setplan'
import { FREE_SESSION, startWorkout, useWeekFull } from '../../db/workouts'
import { getExercise } from '../../config/exercises'
import type { Settings } from '../../db/types'
import { Choice } from '../../ui/controls'

export function StartScreen({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const today = plannedSessionFor(new Date(), s)
  const rotation = sessionRotation(s)
  const plans = usePlans(s)
  const options = [...new Set([...rotation, ...(s.focus === 'gym' ? [] : ['Lauf']), ...(plans ?? []).map((p) => p.session), FREE_SESSION])]
  const wish = (useLocation().state as { session?: string } | null)?.session
  const [session, setSession] = useState(wish ?? today.session ?? FREE_SESSION)
  const plan = plans?.find((p) => p.session === session)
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
        <button className="btn-ghost" onClick={() => nav('/plan-neu')}>+ Neuen Plan erstellen</button>
      </section>
      {plan && plan.items.length > 0 && (
        <section className="card plan-peek" aria-label="Übungen in dieser Einheit">
          <div className="eyebrow">{plan.items.reduce((a, x) => a + x.sets, 0)} Sätze{plan.items.every((x) => getExercise(x.id).type === 'run') ? '' : ` · etwa ${planMinutes(plan.items, s.restSeconds)} min`}</div>
          {plan.items.map((x) => <div key={x.id} className="card-row"><span>{getExercise(x.id).name}</span><span className="muted plan-sets">{x.sets} {x.sets === 1 ? 'Satz' : 'Sätze'}</span></div>)}
        </section>
      )}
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
