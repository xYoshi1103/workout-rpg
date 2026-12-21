import { motion } from 'framer-motion'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GOALS } from '../config/engagement'
import { allExercises, getExercise } from '../config/exercises'
import { db } from '../db/db'
import { addGoal, removeGoal, useGoals } from '../db/engagement'
import type { Settings } from '../db/types'
import { bestWeight } from '../game/goals'
import { formatWeight, fromDisplayWeight, toDisplayWeight, weightStepDisplay } from '../lib/format'
import { Stepper } from '../ui/controls'
import { Sheet } from '../ui/Sheet'

/** Nur Übungen mit Zusatzgewicht eignen sich für ein Gewichtsziel. */
const goalExercises = () => allExercises().filter((e) => (e.type === 'compound' || e.type === 'isolation') && !e.bodyKg && !e.timed)

export function GoalsPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const goals = useGoals()
  const [open, setOpen] = useState(false)
  const [exId, setExId] = useState(() => goalExercises()[0]?.id ?? '')
  const [target, setTarget] = useState(0)
  const [error, setError] = useState('')
  const [best, setBest] = useState(0)

  const active = (goals ?? []).filter((g) => !g.goal.reachedAt)
  const reached = (goals ?? []).filter((g) => g.goal.reachedAt)
  const ex = getExercise(exId)
  const step = weightStepDisplay(ex.stepKg, s.weightUnit)

  const pick = async (id: string) => {
    setExId(id)
    setError('')
    const b = bestWeight(await db.sets.where('exerciseId').equals(id).toArray(), id)
    setBest(b)
    const e = getExercise(id)
    setTarget(toDisplayWeight(b > 0 ? b + e.stepKg * 4 : e.startKg * 2, s.weightUnit))
  }
  const show = () => {
    setOpen(true)
    void pick(exId)
  }
  const save = async () => {
    const ok = await addGoal(db, exId, fromDisplayWeight(target, s.weightUnit))
    if (ok) setOpen(false)
    else setError(active.length >= GOALS.maxActive ? `Höchstens ${GOALS.maxActive} Ziele gleichzeitig.` : 'Das Ziel muss über deinem bisherigen Bestwert liegen.')
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Persönlich</div>
          <h1>Ziele</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>
      <p className="muted" style={{ margin: 0 }}>
        Wähle ein Gewicht, das du einmal bewegen willst. Jede Etappe auf dem Weg gibt einen Dreh am Glücksrad.
      </p>

      {active.length === 0 && goals && (
        <div className="card muted">Noch kein Ziel. Wie wäre es mit einem Gewicht bei deiner Lieblingsübung?</div>
      )}
      {active.map(({ goal, state }) => (
        <motion.section key={goal.id} className="card goal-card" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div className="card-row">
            <strong>{getExercise(goal.exerciseId).name}</strong>
            <span className="num">{formatWeight(state.best, s.weightUnit)} / {formatWeight(goal.targetKg, s.weightUnit)}</span>
          </div>
          <div className="goal-track" role="progressbar" aria-valuenow={Math.round(state.share * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Ziel ${getExercise(goal.exerciseId).name}`}>
            <motion.div className="goal-fill" initial={{ width: 0 }} animate={{ width: `${state.share * 100}%` }} transition={{ duration: 0.7, ease: 'easeOut' }} />
            {state.marks.map((m, i) => (
              <span key={m} className={i < state.reached ? 'goal-mark on' : 'goal-mark'} style={{ left: `${((m - goal.startKg) / (goal.targetKg - goal.startKg)) * 100}%` }} />
            ))}
          </div>
          <span className="muted" style={{ fontSize: 13 }}>
            {state.next != null ? `Nächste Etappe: ${formatWeight(state.next, s.weightUnit)}` : 'Geschafft!'} · Etappe {state.reached} von {state.marks.length}
          </span>
          <button className="btn-ghost small" onClick={() => void removeGoal(db, goal.id!)}>Ziel entfernen</button>
        </motion.section>
      ))}

      {reached.length > 0 && (
        <section className="section">
          <h2>Erreicht</h2>
          {reached.map(({ goal }) => (
            <div key={goal.id} className="card card-row">
              <span>{getExercise(goal.exerciseId).name}</span>
              <span className="stamp small">{formatWeight(goal.targetKg, s.weightUnit)}</span>
            </div>
          ))}
        </section>
      )}

      <div className="footer-actions">
        <button className="btn-primary" onClick={show} disabled={active.length >= GOALS.maxActive}>Neues Ziel</button>
      </div>

      <Sheet open={open} title="Neues Ziel" onClose={() => setOpen(false)}>
        <div className="field">
          <label htmlFor="goal-ex" className="muted">Übung</label>
          <select id="goal-ex" className="select" value={exId} onChange={(e) => void pick(e.target.value)}>
            {goalExercises().map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Bisheriger Bestwert: <strong style={{ color: 'var(--text)' }}>{best > 0 ? formatWeight(best, s.weightUnit) : 'noch keiner'}</strong>
        </p>
        <Stepper
          label="Zielgewicht"
          value={target}
          step={step}
          min={0}
          max={600}
          format={(v) => `${v} ${s.weightUnit}`}
          onChange={setTarget}
        />
        {error && <div role="alert" className="error-text">{error}</div>}
        <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => void save()}>Ziel setzen</button>
        <button className="btn-ghost" onClick={() => setOpen(false)}>Abbrechen</button>
      </Sheet>
    </div>
  )
}
