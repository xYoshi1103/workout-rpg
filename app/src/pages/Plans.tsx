import { useNavigate } from 'react-router-dom'
import { PROGRAMS, type Program } from '../config/program'
import { usePlans } from '../db/library'
import { useProgram } from '../db/program'
import type { Settings } from '../db/types'
import { useActiveWorkout, useToday } from '../db/workouts'
import { daysIn, exercisesOf, sessionMinutes, slotsOf } from '../game/program'
import { whenText } from '../lib/when'
import { Icon } from '../ui/Icon'

const span = (n: number[]) => {
  const lo = Math.min(...n), hi = Math.max(...n)
  return lo === hi ? `${hi}` : `${lo}–${hi}`
}
/** Eckdaten eines Plans, aus dem Ablauf gerechnet */
function facts(p: Program) {
  const slots = slotsOf(p)
  return `${p.weeks} Wochen, ${span(slots.map((x) => daysIn(p, x.week)))}-mal pro Woche, bis ${Math.max(...slots.map((x) => sessionMinutes(exercisesOf(p, x.week, x.session))))} Min.`
}

/** Auswahl: Pläne mit festem Ablauf, eigene Pläne und freies Training */
export function PlansPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const today = useToday()
  const program = useProgram()
  const active = useActiveWorkout()
  const own = usePlans(s)?.filter((p) => p.own)
  if (program === undefined || active === undefined || !own) return null
  const others = PROGRAMS.filter((p) => p.id !== program?.plan.id)

  return (
    <div className="app">
      <header className="page-top"><h1>Pläne</h1></header>

      {program && (
        <button type="button" className="plan-now" onClick={() => nav(`/plan/${program.plan.id}`)}>
          <span className="today-live">{program.next ? 'Dein Plan' : 'Geschafft'}</span>
          <strong>{program.plan.name}</strong>
          <small>{program.next ? `Woche ${program.week} von ${program.plan.weeks}. ${whenText(program.nextDay, today)}: ${program.next.session}` : `Alle ${program.slots.length} Trainings gemacht`}</small>
          <i aria-hidden="true"><b style={{ width: `${(program.done / program.slots.length) * 100}%` }} /></i>
        </button>
      )}

      <h2>{program ? 'Andere Pläne' : 'Such dir einen aus'}</h2>
      <div className="plan-list">
        {others.map((p) => (
          <button type="button" key={p.id} className="plan-card-btn" onClick={() => nav(`/plan/${p.id}`)}>
            <span>
              <strong>{p.name}</strong>
              <small>{p.hint}</small>
              <span className="plan-facts num">{facts(p)}</span>
            </span>
            <Icon name="next" />
          </button>
        ))}
      </div>

      <h2>Eigene Pläne</h2>
      <nav className="rows" aria-label="Eigene Pläne">
        {active && <button onClick={() => nav('/workout')}><span><strong>Laufendes Training</strong><small>{active.session}</small></span><Icon name="next" /></button>}
        {!active && own.map((p) => <button key={p.session} onClick={() => nav('/workout', { state: { session: p.session } })}><span><strong>{p.session}</strong><small>{p.items.length} {p.items.length === 1 ? 'Übung' : 'Übungen'}</small></span><Icon name="next" /></button>)}
        <button onClick={() => nav('/plan-neu')}><span><strong>Eigenen Plan erstellen</strong><small>Muskeln und Zeit wählen, die App schlägt Übungen vor</small></span><Icon name="plus" /></button>
        {!active && <button onClick={() => nav('/workout')}><span><strong>Freies Training</strong><small>Einzelne Einheit, Cardio oder einfach drauflos</small></span><Icon name="next" /></button>}
        <button onClick={() => nav('/uebungen')}><span><strong>Alle Übungen</strong><small>Ansehen, ändern, neu anlegen</small></span><Icon name="next" /></button>
      </nav>
    </div>
  )
}
