import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getExercise } from '../../config/exercises'
import { usePlans } from '../../db/library'
import type { Settings } from '../../db/types'
import { FREE_SESSION, startWorkout, useWeekFull } from '../../db/workouts'
import { Choice } from '../../ui/controls'
import { Icon } from '../../ui/Icon'
import { amountText, planSummary } from '../../ui/PlanEditor'

/** Training außerhalb des 10-Wochen-Programms */
export function StartScreen({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const plans = usePlans(s)
  const wish = (useLocation().state as { session?: string } | null)?.session
  const [session, setSession] = useState(wish ?? FREE_SESSION)
  const plan = plans?.find((p) => p.session === session)
  const weekFull = useWeekFull()
  const [busy, setBusy] = useState(false)
  const options = [...new Set([FREE_SESSION, ...(plans ?? []).map((p) => p.session), 'Lauf'])]

  return (
    <div className="app">
      <header className="tr-top">
        <button type="button" className="icon-plain" aria-label="Zurück" onClick={() => nav('/plan')}><Icon name="back" /></button>
        <h2>Freies Training</h2>
        <span className="icon-plain" aria-hidden="true" />
      </header>
      {weekFull && <div className="preview stall" role="status"><strong>Dein Wochenpensum ist voll.</strong> Du kannst trotzdem trainieren, Erz gibt es dafür kaum noch. Dein Körper wird in der Pause stärker.</div>}
      <Choice label="Einheit" cols={2} value={session} onChange={setSession} options={options.map((o) => ({ value: o, label: o }))} />
      <button className="btn-ghost" onClick={() => nav('/plan-neu')}>Eigenen Plan erstellen</button>
      {plan && plan.items.length > 0 ? (
        <section className="card plan-peek" aria-label="Übungen in dieser Einheit">
          <div className="muted">{planSummary(plan.items, s).replace(' · ', ', ')}</div>
          {plan.items.map((x) => <div key={x.id} className="card-row"><span>{getExercise(x.id).name}</span><span className="muted plan-sets">{amountText(x)}</span></div>)}
        </section>
      ) : session === FREE_SESSION && <p className="muted" style={{ margin: 0 }}>Du wählst die Übungen während des Trainings.</p>}
      <div className="footer-actions">
        <button
          className="btn-primary"
          disabled={busy}
          onClick={async () => {
            if (busy) return // verhindert doppelte Trainings bei langsamem Speicher
            setBusy(true)
            try {
              await startWorkout(session)
              nav('/workout', { replace: true })
            } finally {
              setBusy(false)
            }
          }}
        >
          Training starten
        </button>
      </div>
    </div>
  )
}
