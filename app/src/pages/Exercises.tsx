import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EXERCISE_GROUPS, allExercises, type Exercise } from '../config/exercises'
import { db } from '../db/db'
import { resetTemplate, saveTemplate, useCustomExercises, usePlans } from '../db/library'
import type { Settings } from '../db/types'
import { Choice } from '../ui/controls'
import { ExerciseDetail } from '../ui/ExerciseDetail'
import { ExerciseForm } from '../ui/ExerciseForm'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import { PlanEditor } from '../ui/PlanEditor'
import { toMinutes, toSets } from '../game/setplan'

type Tab = 'plan' | 'lib'

export function ExercisesPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const [tab, setTab] = useState<Tab>('lib')

  return (
    <div className="app">
      <header className="tr-top">
        <button type="button" className="icon-plain" aria-label="Zurück" onClick={() => nav('/plan')}><Icon name="back" /></button>
        <h2>Übungen und Pläne</h2>
        <span className="icon-plain" aria-hidden="true" />
      </header>
      <Choice
        label="Bereich"
        cols={2}
        value={tab}
        onChange={setTab}
        options={[{ value: 'lib', label: 'Übungen' }, { value: 'plan', label: 'Eigene Pläne' }]}
      />
      {tab === 'plan' ? <Plans settings={s} /> : <Library settings={s} />}
    </div>
  )
}

/* ---------- Pläne ---------- */

function Plans({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const plans = usePlans(s)
  const [remove, setRemove] = useState<string | null>(null)
  if (!plans) return null

  return (
    <>
      <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => nav('/plan-neu')}>Neuen Plan erstellen</button>
      <p className="muted" style={{ margin: 0 }}>
        Tippe eine Übung an, um Sätze zu ändern oder sie zu tauschen. Das gilt ab dem nächsten freien Training. Pläne mit festem Ablauf bleiben, wie sie sind.
      </p>
      {plans.map((p) => (
        <section key={p.session} className="card plan-card" aria-label={p.session}>
          <div className="card-row">
            <strong style={{ fontSize: 18 }}>{p.session}</strong>
            {p.own
              ? <button className="btn-ghost small" onClick={() => setRemove(p.session)}>Löschen</button>
              : p.custom && <button className="btn-ghost small" onClick={() => void resetTemplate(db, p.session)}>Standard</button>}
          </div>
          <PlanEditor items={p.items} settings={s} onChange={(items) => void saveTemplate(db, p.session, items.map((x) => x.id), toSets(items), undefined, toMinutes(items))} />
          {p.fixedSets && !p.own && (
            <button className="btn-ghost" onClick={() => void saveTemplate(db, p.session, p.items.map((x) => x.id), undefined, undefined, toMinutes(p.items))}>Sätze neu berechnen</button>
          )}
        </section>
      ))}
      <p className="muted" style={{ margin: 0, fontSize: 14 }}>
        Die Sätze rechnet die App aus deinem Ziel und deinen Trainingstagen aus: genug für jeden Muskel pro Woche, aber nie unnötig viele in einer Einheit.
      </p>
      <Sheet open={!!remove} title={`${remove ?? ''} löschen?`} onClose={() => setRemove(null)}>
        <p className="muted" style={{ margin: 0 }}>Der Plan verschwindet. Deine Trainings damit bleiben erhalten.</p>
        <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => { if (remove) void resetTemplate(db, remove); setRemove(null) }}>Plan löschen</button>
        <button className="btn-ghost" onClick={() => setRemove(null)}>Behalten</button>
      </Sheet>
    </>
  )
}

/* ---------- Bibliothek ---------- */

function Library({ settings: s }: { settings: Settings }) {
  const custom = useCustomExercises()
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<'alle' | Exercise['group']>('alle')
  const [open, setOpen] = useState<Exercise | null>(null)
  const [form, setForm] = useState<{ existing?: Exercise } | null>(null)

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return allExercises().filter(
      (x) => (group === 'alle' || x.group === group) && (!needle || x.name.toLowerCase().includes(needle)),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, group, custom])

  return (
    <>
      <input className="text-input" aria-label="Übung suchen" placeholder="Übung suchen" value={q} onChange={(e) => setQ(e.target.value)} />
      <select className="text-input" aria-label="Muskelgruppe" value={group} onChange={(e) => setGroup(e.target.value as typeof group)}>
        <option value="alle">Alle Muskelgruppen</option>
        {EXERCISE_GROUPS.map((g) => <option key={g}>{g}</option>)}
      </select>
      <div className="picker-list" style={{ maxHeight: 'none' }}>
        {list.map((x) => (
          <button key={x.id} type="button" className="picker-item" onClick={() => setOpen(x)}>
            <span>{x.name}{x.custom && <span className="pr-tag" style={{ marginLeft: 8 }}>Eigene</span>}</span>
            <span className="muted" style={{ fontSize: 13 }}>{x.group}</span>
          </button>
        ))}
        {list.length === 0 && <div className="muted">Nichts gefunden.</div>}
      </div>
      <button className="btn-ghost" onClick={() => setForm({})}>Eigene Übung anlegen</button>
      {form && (
        <ExerciseForm
          key={form.existing?.id ?? 'neu'}
          open
          existing={form.existing}
          unit={s.weightUnit}
          onClose={() => setForm(null)}
          onSaved={() => setOpen(null)}
        />
      )}
      {open && <ExerciseDetail key={open.id} ex={open} s={s} onClose={() => setOpen(null)} onEdit={() => { setForm({ existing: open }); setOpen(null) }} />}
    </>
  )
}
