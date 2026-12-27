import { SETPLAN } from '../config/muscles'
import { MinutesSlider } from '../ui/MinutesSlider'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EXERCISES } from '../config/exercises'
import { MUSCLES, type MuscleId } from '../config/muscles'
import { db } from '../db/db'
import { saveTemplate, usePlans } from '../db/library'
import type { Settings } from '../db/types'
import { FREE_SESSION } from '../db/workouts'
import { generatePlan, muscleSets, planName, toMinutes, toSets, type GeneratedPlan } from '../game/setplan'
import { fmt } from '../lib/format'
import { Choice, Section } from '../ui/controls'
import { PlanEditor } from '../ui/PlanEditor'

const NEW = ''
const DEVICES = EXERCISES.filter((e) => e.type === 'run' && e.id !== 'lauf')

/** Plan-Generator: Muskeln und Zeit wählen, Vorschlag anpassen, speichern. */
export function PlanNewPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const plans = usePlans(s)
  const [muscles, setMuscles] = useState<MuscleId[]>([])
  const [devices, setDevices] = useState<string[]>([])
  const [cardioMin, setCardioMin] = useState(10)
  const [minutes, setMinutes] = useState(45)
  const [perWeek, setPerWeek] = useState('2')
  const [plan, setPlan] = useState<GeneratedPlan | null>(null)
  const [name, setName] = useState('')
  const [target, setTarget] = useState(NEW)
  const [error, setError] = useState<string | null>(null)

  const label = (m: MuscleId) => MUSCLES.find((x) => x.id === m)!.label
  const mix = () => setPlan(generatePlan({ muscles, minutes: muscles.length ? Math.min(minutes, SETPLAN.cardioMax) : minutes, perWeek: Number(perWeek), goal: s.goal, rest: s.restSeconds, cardio: { ids: devices, minutes: cardioMin } }, Math.random))
  const create = () => {
    mix()
    setName(planName(muscles, devices.length > 0))
    setError(null)
    window.scrollTo(0, 0)
  }

  const save = async () => {
    if (!plan || !plans) return
    const title = target === NEW ? name.trim() : target
    if (!plan.items.length) return setError('Der Plan braucht mindestens eine Übung.')
    if (!title) return setError('Gib dem Plan einen Namen.')
    if (target === NEW && [FREE_SESSION, ...plans.map((p) => p.session)].some((x) => x.toLowerCase() === title.toLowerCase())) {
      return setError('Einen Plan mit diesem Namen gibt es schon. Nimm einen anderen Namen oder ersetze ihn unten.')
    }
    await saveTemplate(db, title, plan.items.map((x) => x.id), toSets(plan.items), target === NEW ? true : undefined, toMinutes(plan.items))
    nav('/workout', { replace: true, state: { session: title } })
  }

  const got = plan ? muscleSets(plan.items) : null

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Neuer Plan</div>
          <h1>{plan ? 'Dein Plan' : 'Was willst du trainieren?'}</h1>
        </div>
        <button className="icon-btn" aria-label={plan ? 'Zurück zur Auswahl' : 'Zurück'} onClick={() => (plan ? setPlan(null) : nav(-1))}>✕</button>
      </header>

      {!plan ? (
        <>
          <Section title="Muskeln">
            <div className="muscle-chips" role="group" aria-label="Muskeln">
              {MUSCLES.map((m) => {
                const on = muscles.includes(m.id)
                return (
                  <button key={m.id} type="button" aria-pressed={on} className={`chip ${on ? 'on' : ''}`} onClick={() => setMuscles((l) => (l.includes(m.id) ? l.filter((x) => x !== m.id) : [...l, m.id]))}>
                    {m.label}
                  </button>
                )
              })}
            </div>
          </Section>
          <Section title="Cardio" hint="Freiwillig. Kommt im Plan zuletzt, damit du für die schweren Sätze frisch bist.">
            <div className="muscle-chips" role="group" aria-label="Cardio-Geräte">
              {DEVICES.map((e) => {
                const on = devices.includes(e.id)
                return (
                  <button key={e.id} type="button" aria-pressed={on} className={`chip ${on ? 'on' : ''}`} onClick={() => setDevices((l) => (l.includes(e.id) ? l.filter((x) => x !== e.id) : [...l, e.id]))}>
                    {e.name}
                  </button>
                )
              })}
            </div>
            {devices.length > 0 && muscles.length > 0 && (
              <>
                <strong>Cardio-Zeit</strong>
                <MinutesSlider label="Cardio-Zeit" open value={cardioMin} onChange={setCardioMin} />
              </>
            )}
          </Section>
          <Section title="Wie viel Zeit hast du?" hint={devices.length ? 'Insgesamt, Cardio ist schon dabei.' : undefined}>
            <MinutesSlider label="Zeit" min={15} open={!muscles.length} value={muscles.length ? Math.min(minutes, SETPLAN.cardioMax) : minutes} onChange={setMinutes} />
          </Section>
          {muscles.length > 0 && <Section title="Wie oft pro Woche?" hint="Öfter heißt: weniger Sätze pro Einheit nötig.">
            <Choice label="Häufigkeit" cols={3} value={perWeek} onChange={setPerWeek} options={['1', '2', '3'].map((v) => ({ value: v, label: `${v}-mal` }))} />
          </Section>}
          <div className="footer-actions">
            <button className="btn-primary" disabled={!muscles.length && !devices.length} onClick={create}>{muscles.length || devices.length ? 'Plan erstellen' : 'Wähle Muskeln oder Cardio'}</button>
          </div>
        </>
      ) : (
        <>
          {plan.missing.length > 0 && (
            <div className="preview stall" role="status">Für {plan.missing.map(label).join(', ')} reicht die Zeit nicht. Nimm mehr Zeit, weniger Muskeln oder kürzeres Cardio.</div>
          )}
          <section className="card plan-card" aria-label="Vorschlag">
            <PlanEditor items={plan.items} settings={s} onChange={(items) => setPlan({ ...plan, items })} />
          </section>
          {muscles.length > 0 && <button className="btn-ghost" onClick={mix}>Neu mischen</button>}
          {!!got?.size && <Section title="Sätze je Muskel" hint="Muskeln, die nur mithelfen, zählen halb.">
            <div className="muted">
              {MUSCLES.filter((m) => got?.get(m.id)).map((m) => `${m.label} ${fmt(got!.get(m.id)!)}`).join(' · ')}
            </div>
          </Section>}
          <Section title="Speichern">
            <label className="field">
              <span className="muted">Wohin?</span>
              <select className="text-input" value={target} onChange={(e) => { setTarget(e.target.value); setError(null) }}>
                <option value={NEW}>Als zusätzlichen Plan</option>
                {(plans ?? []).filter((p) => p.session !== 'Lauf').map((p) => <option key={p.session} value={p.session}>{p.session} ersetzen</option>)}
              </select>
            </label>
            {target === NEW && (
              <label className="field">
                <span className="muted">Name</span>
                <input className="text-input" value={name} maxLength={40} onChange={(e) => { setName(e.target.value); setError(null) }} />
              </label>
            )}
          </Section>
          {error && <div role="alert" className="error-text">{error}</div>}
          <div className="footer-actions">
            <button className="btn-primary" onClick={() => void save()}>Plan speichern</button>
          </div>
        </>
      )}
    </div>
  )
}
