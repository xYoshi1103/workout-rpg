import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { WEEKDAYS_SHORT } from '../config/defaults'
import { getExercise } from '../config/exercises'
import { PROGRAM_WARMUP, PROGRAM_WEEKS } from '../config/program'
import { db } from '../db/db'
import { startProgram, startProgramWorkout, useProgram } from '../db/program'
import type { SetPlan } from '../db/types'
import { useActiveWorkout, useToday } from '../db/workouts'
import { SLOTS, blockOf, daysIn, exercisesOf, planText, sessionMinutes } from '../game/program'
import { dateOfDay, weekStart, weekdayOf } from '../lib/date'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'

const restText = (sets: readonly SetPlan[]) => {
  const r = sets.map((x) => x.rest), lo = Math.min(...r), hi = Math.max(...r)
  return `${lo === hi ? lo : `${lo}–${hi}`} s Pause`
}

export function PlanPage() {
  const nav = useNavigate()
  const today = useToday()
  const program = useProgram()
  const active = useActiveWorkout()
  const [picked, setPicked] = useState<number | null>(null)
  const [restart, setRestart] = useState(false)
  // Nach einem Neustart wieder zur ersten Einheit
  const run = program?.start.run
  useEffect(() => setPicked(null), [run])
  if (program === undefined || active === undefined) return null

  const slot = SLOTS[picked ?? program?.next?.index ?? 0]
  const slots = SLOTS.filter((x) => x.week === slot.week)
  const block = blockOf(slot.week)
  const list = exercisesOf(slot.week, slot.session)
  const dayOf = new Map([...(program?.days ?? [])].map(([d, x]) => [x.index, d]))
  const date = (index: number) => program?.finished.get(index) ?? dayOf.get(index)
  const shown = date(slot.index)
  const done = program?.finished.has(slot.index)
  const weekDone = (w: number) => !!program && SLOTS.every((x) => x.week !== w || program.finished.has(x.index))
  const monday = weekStart(today) + 7

  return (
    <div className="app">
      <header className="page-top">
        <h1>Dein Plan</h1>
        <p className="muted">Woche {block.weeks[0]} bis {block.weeks[1]}: {daysIn(slot.week)} Trainings, {7 - daysIn(slot.week)} Tage frei</p>
      </header>

      <div className="wk-pick" role="group" aria-label="Woche">
        {Array.from({ length: PROGRAM_WEEKS }, (_, k) => k + 1).map((w) => (
          <button key={w} type="button" aria-label={`Woche ${w}${weekDone(w) ? ', geschafft' : ''}`} aria-pressed={w === slot.week} className={weekDone(w) ? 'done' : ''} onClick={() => setPicked(SLOTS.find((x) => x.week === w && !program?.finished.has(x.index))?.index ?? SLOTS.find((x) => x.week === w)!.index)}>{w}</button>
        ))}
      </div>

      <div className="slot-pick" role="group" aria-label={`Trainings in Woche ${slot.week}`}>
        {slots.map((x, k) => {
          const d = date(x.index)
          const ok = program?.finished.has(x.index)
          return (
            <button key={x.index} type="button" aria-pressed={x.index === slot.index} className={ok ? 'done' : ''} onClick={() => setPicked(x.index)}>
              <b>{x.session}</b>
              <small>{ok && <Icon name="check" size={13} />}{d == null ? `Tag ${k + 1}` : d === today ? 'heute' : `${WEEKDAYS_SHORT[weekdayOf(d)]} ${dateOfDay(d).getDate()}.${dateOfDay(d).getMonth() + 1}.`}</small>
            </button>
          )
        })}
      </div>

      <section className="plan-exs" aria-label={`Übungen für ${slot.session}`}>
        <div className="card-row"><h2>{slot.session}</h2><span className="muted num">{list.reduce((a, x) => a + x.sets.length, 0)} Sätze, {sessionMinutes(list)} Minuten</span></div>
        {list.map((x) => (
          <div key={x.id} className="plan-ex">
            <strong>{getExercise(x.id).name}</strong>
            <div className="rep-chips">
              {x.sets[0].kind === 'free'
                ? <span>{x.sets.length} Sätze, Anzahl frei</span>
                : x.sets.map((p, k) => <span key={k} className="num">{planText(p)}</span>)}
              <small className="num">{restText(x.sets)}</small>
            </div>
          </div>
        ))}
        <p className="muted">Vorher: {PROGRAM_WARMUP}. Die Zahlen sind Wiederholungen je Satz.</p>
      </section>

      {!program ? (
        <button className="btn-primary" onClick={() => void startProgram(today)}>Programm heute starten</button>
      ) : !done && !active && shown !== undefined && (
        <button className={slot.index === program.next?.index && shown === today ? 'btn-primary' : 'btn-ghost'} onClick={() => void startProgramWorkout(db, program.start, slot).then(() => nav('/workout'))}>
          {shown === today ? 'Training starten' : `${slot.session} schon heute machen`}
        </button>
      )}

      <nav className="rows" aria-label="Mehr zum Training">
        <button onClick={() => nav('/workout')}><span><strong>{active ? 'Laufendes Training' : 'Freies Training'}</strong><small>{active ? active.session : 'Eigener Plan, Cardio oder einfach drauflos'}</small></span><Icon name="next" /></button>
        <button onClick={() => nav('/uebungen')}><span><strong>Übungen und eigene Pläne</strong><small>Ansehen, ändern, neu anlegen</small></span><Icon name="next" /></button>
        {program && <button onClick={() => setRestart(true)}><span><strong>Programm neu starten</strong><small>Zurück zu Woche 1</small></span><Icon name="next" /></button>}
      </nav>

      <Sheet open={restart} title="Von vorn beginnen?" onClose={() => setRestart(false)}>
        <p className="muted" style={{ margin: 0 }}>Das Programm springt auf Woche 1. Deine Trainings, Rekorde, Fotos und dein Geld bleiben, und die App schlägt dir weiter deine Gewichte vor.</p>
        <button className="btn-primary" onClick={() => { void startProgram(today); setRestart(false) }}>Heute neu starten</button>
        {weekdayOf(today) !== 0 && <button className="btn-ghost" onClick={() => { void startProgram(monday); setRestart(false) }}>Am Montag neu starten</button>}
        <button className="btn-ghost" onClick={() => setRestart(false)}>Weitermachen wie bisher</button>
      </Sheet>
    </div>
  )
}
