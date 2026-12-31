import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { WEEKDAYS_SHORT } from '../config/defaults'
import { getExercise } from '../config/exercises'
import { PROGRAMS, PROGRAM_WARMUP, type Program } from '../config/program'
import { setPlanSwap } from '../db/coach'
import { db } from '../db/db'
import { startProgram, startProgramWorkout, stopProgram, useProgram } from '../db/program'
import type { SetPlan } from '../db/types'
import { useActiveWorkout, useToday } from '../db/workouts'
import { blockOf, daysIn, exercisesOf, planText, sessionMinutes, setsText, shortSession, slotsOf, withSwaps } from '../game/program'
import { dateOfDay, weekStart, weekdayOf } from '../lib/date'
import { formatClock } from '../lib/format'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import { StartSheet } from '../ui/StartSheet'

const restText = (sec: number) => (sec < 120 ? `${sec} s` : sec % 60 ? `${formatClock(sec)} min` : `${sec / 60} min`)
const repsText = (p: SetPlan) => (p.kind === 'free' ? 'Anzahl frei' : p.kind === 'time' ? planText(p) : p.kind === 'side' ? planText(p).replace(' je', ' Wdh. je') : `${planText(p)} Wdh.`)

/** Ein Plan mit festem Ablauf: ansehen, starten, durchblättern */
export function PlanPage() {
  const { id } = useParams()
  const plan = PROGRAMS.find((p) => p.id === id)
  return plan ? <PlanView key={plan.id} plan={plan} /> : <Navigate to="/plan" replace />
}

function PlanView({ plan }: { plan: Program }) {
  const nav = useNavigate()
  const today = useToday()
  const running = useProgram()
  /** Nur gesetzt, wenn genau dieser Plan läuft */
  const program = running && running.plan.id !== plan.id ? null : running
  const active = useActiveWorkout()
  const [picked, setPicked] = useState<number | null>(null)
  const [sheet, setSheet] = useState<'start' | 'restart' | 'stop' | null>(null)
  // Nach einem Neustart wieder zur ersten Einheit
  const run = program?.start.run
  useEffect(() => setPicked(null), [run])
  if (program === undefined || active === undefined) return null

  const SLOTS = slotsOf(plan)
  const slot = SLOTS[picked ?? program?.next?.index ?? 0]
  const slots = SLOTS.filter((x) => x.week === slot.week)
  const block = blockOf(plan, slot.week)
  const original = exercisesOf(plan, slot.week, slot.session)
  const list = withSwaps(original, program?.start.swaps)
  const dayOf = new Map([...(program?.days ?? [])].map(([d, x]) => [x.index, d]))
  const date = (index: number) => program?.finished.get(index) ?? dayOf.get(index)
  const shown = date(slot.index)
  const done = program?.finished.has(slot.index)
  const weekDone = (w: number) => !!program && SLOTS.every((x) => x.week !== w || program.finished.has(x.index))
  const monday = weekStart(today) + 7

  return (
    <div className="app">
      <header className="tr-top">
        <button type="button" className="icon-plain" aria-label="Zurück zu allen Plänen" onClick={() => nav('/plan')}><Icon name="back" /></button>
        <h2>{plan.name}</h2>
        <span className="icon-plain" aria-hidden="true" />
      </header>
      {!program && <p className="muted plan-about">{plan.about} {plan.hint}.</p>}
      <p className="muted plan-about">{block.weeks[0] === block.weeks[1] ? `Woche ${block.weeks[0]}` : `Woche ${block.weeks[0]} bis ${block.weeks[1]}`}: {daysIn(plan, slot.week)} Trainings, {7 - daysIn(plan, slot.week)} Tage frei{block.light ? '. Weniger Sätze, damit du dich erholst.' : ''}</p>

      <div className={`wk-pick ${plan.weeks === 8 ? 'four' : ''}`} role="group" aria-label="Woche">
        {Array.from({ length: plan.weeks }, (_, k) => k + 1).map((w) => (
          <button key={w} type="button" aria-label={`Woche ${w}${weekDone(w) ? ', geschafft' : ''}`} aria-pressed={w === slot.week} className={weekDone(w) ? 'done' : ''} onClick={() => setPicked(SLOTS.find((x) => x.week === w && !program?.finished.has(x.index))?.index ?? SLOTS.find((x) => x.week === w)!.index)}>{w}</button>
        ))}
      </div>

      <div className="slot-pick" role="group" aria-label={`Trainings in Woche ${slot.week}`}>
        {slots.map((x, k) => {
          const d = date(x.index)
          const ok = program?.finished.has(x.index)
          return (
            <button key={x.index} type="button" aria-pressed={x.index === slot.index} className={ok ? 'done' : ''} onClick={() => setPicked(x.index)}>
              <b>{slots.length > 2 ? shortSession(x.session) : x.session}</b>
              <small>{ok && <Icon name="check" size={13} />}{d == null ? `Tag ${k + 1}` : d === today ? 'heute' : `${ok && slots.length > 4 ? '' : `${WEEKDAYS_SHORT[weekdayOf(d)]} `}${dateOfDay(d).getDate()}.${dateOfDay(d).getMonth() + 1}.`}</small>
            </button>
          )
        })}
      </div>

      <section className="plan-exs" aria-label={`Übungen für ${slot.session}`}>
        <div className="card-row"><h2>{slot.session}</h2><span className="muted num">{list.reduce((a, x) => a + x.sets.length, 0)} Sätze, {sessionMinutes(list)} Minuten</span></div>
        {list.map((x, i) => (
          <details key={`${slot.week}-${slot.session}-${x.id}`} className="plan-ex">
            <summary><span><strong lang="de">{getExercise(x.id).name}</strong><small className="num">{setsText(x.sets)}</small>{x.id !== original[i].id && <small>statt {getExercise(original[i].id).name}</small>}</span><Icon name="next" size={20} /></summary>
            <ol>
              {x.sets.map((p, k) => <li key={k} className="num"><span>Satz {k + 1}</span><b>{repsText(p)}</b><span>{restText(p.rest)} Pause</span></li>)}
            </ol>
            {x.id !== original[i].id && <button type="button" className="btn-ghost small plan-back" onClick={() => void setPlanSwap(original[i].id)}>Wieder {getExercise(original[i].id).name}</button>}
          </details>
        ))}
        <p className="muted">Vorher: {PROGRAM_WARMUP}. Tippe auf eine Übung, um jeden Satz und die Pausen zu sehen.</p>
      </section>

      {!program ? (
        <button className="btn-primary" onClick={() => setSheet('start')}>Diesen Plan starten</button>
      ) : !done && !active && shown !== undefined && (
        <button className={slot.index === program.next?.index && shown === today ? 'btn-primary' : 'btn-ghost'} onClick={() => void startProgramWorkout(db, program.start, slot).then(() => nav('/workout'))}>
          {shown === today ? 'Training starten' : `${slot.session} schon heute machen`}
        </button>
      )}

      {program && (
        <nav className="rows" aria-label="Plan ändern">
          {!plan.retired && <button onClick={() => setSheet('restart')}><span><strong>Neu starten</strong><small>Zurück zu Woche 1</small></span><Icon name="next" /></button>}
          <button onClick={() => setSheet('stop')}><span><strong>Plan beenden</strong><small>{plan.retired ? 'Deine Trainings bleiben' : 'Du kannst ihn später fortsetzen'}</small></span><Icon name="next" /></button>
        </nav>
      )}

      <StartSheet open={sheet === 'start'} plan={plan} onClose={() => setSheet(null)} />
      <Sheet open={sheet === 'restart'} title="Von vorn beginnen?" onClose={() => setSheet(null)}>
        <p className="muted" style={{ margin: 0 }}>Der Plan springt auf Woche 1. Deine Trainings, Rekorde, Fotos und dein Geld bleiben, und die App schlägt dir weiter deine Gewichte vor.</p>
        <button className="btn-primary" onClick={() => { void startProgram(plan.id, today); setSheet(null) }}>Heute neu starten</button>
        {weekdayOf(today) !== 0 && <button className="btn-ghost" onClick={() => { void startProgram(plan.id, monday); setSheet(null) }}>Am Montag neu starten</button>}
        <button className="btn-ghost" onClick={() => setSheet(null)}>Weitermachen wie bisher</button>
      </Sheet>
      <Sheet open={sheet === 'stop'} title="Plan beenden?" onClose={() => setSheet(null)}>
        <p className="muted" style={{ margin: 0 }}>Alles, was du trainiert hast, bleibt.{plan.retired ? ' Diese alte Fassung steht danach nicht mehr zur Auswahl.' : ' Willst du später weitermachen, öffnest du den Plan einfach wieder.'}</p>
        <button className="btn-primary" onClick={() => { void stopProgram(); setSheet(null); nav('/plan') }}>Plan beenden</button>
        <button className="btn-ghost" onClick={() => setSheet(null)}>Weitermachen wie bisher</button>
      </Sheet>
    </div>
  )
}
