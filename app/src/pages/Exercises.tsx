import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EXERCISE_GROUPS, allExercises, type Exercise } from '../config/exercises'
import { featureLevel, featureOpen } from '../game/rewards'
import { db } from '../db/db'
import { deleteCustomExercise, resetTemplate, saveTemplate, useCustomExercises, usePlans } from '../db/library'
import type { Profile, Settings } from '../db/types'
import { useExerciseHistory } from '../db/workouts'
import { exerciseSeries, exerciseSummary, metricFor } from '../game/charts'
import { levelFromXp } from '../game/level'
import { fmtInt, formatDistance, formatPace, formatWeight } from '../lib/format'
import { Choice } from '../ui/controls'
import { LineChart } from '../ui/Charts'
import { ExerciseForm } from '../ui/ExerciseForm'
import { Sheet } from '../ui/Sheet'
import { PlanEditor } from '../ui/PlanEditor'
import { toMinutes, toSets } from '../game/setplan'

type Tab = 'plan' | 'lib'
const CUSTOM_LEVEL = featureLevel('custom-exercises')

export function ExercisesPage({ settings: s, profile }: { settings: Settings; profile: Profile }) {
  const nav = useNavigate()
  const [tab, setTab] = useState<Tab>('plan')
  const customOpen = featureOpen('custom-exercises', levelFromXp(profile.xp).level, profile.prestige)

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Training</div>
          <h1>Übungen und Pläne</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück zum Dashboard" onClick={() => nav('/')}>✕</button>
      </header>
      <Choice
        label="Bereich"
        cols={2}
        value={tab}
        onChange={setTab}
        options={[{ value: 'plan', label: 'Meine Pläne' }, { value: 'lib', label: 'Bibliothek' }]}
      />
      {tab === 'plan' ? <Plans settings={s} /> : <Library settings={s} locked={!customOpen} />}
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
        Tippe eine Übung an, um Sätze zu ändern oder sie zu tauschen. Das gilt ab dem nächsten Workout.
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
        <p className="muted" style={{ margin: 0 }}>Der Plan verschwindet. Deine Workouts damit bleiben erhalten.</p>
        <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => { if (remove) void resetTemplate(db, remove); setRemove(null) }}>Plan löschen</button>
        <button className="btn-ghost" onClick={() => setRemove(null)}>Behalten</button>
      </Sheet>
    </>
  )
}

/* ---------- Bibliothek ---------- */

function Library({ settings: s, locked }: { settings: Settings; locked: boolean }) {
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
      <button className="btn-ghost" disabled={locked} onClick={() => setForm({})}>
        {locked ? `Eigene Übungen ab Level ${CUSTOM_LEVEL}` : '+ Eigene Übung anlegen'}
      </button>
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
      {open && <Detail key={open.id} ex={open} s={s} onClose={() => setOpen(null)} onEdit={() => { setForm({ existing: open }); setOpen(null) }} />}
    </>
  )
}

function Detail({ ex, s, onClose, onEdit }: { ex: Exercise; s: Settings; onClose: () => void; onEdit: () => void }) {
  const history = useExerciseHistory(ex.id)
  const [msg, setMsg] = useState<string | null>(null)
  const work = history ?? []
  const sum = exerciseSummary(work)
  const series = exerciseSeries(work, metricFor(ex.id))
  const best =
    sum.metric === 'oneRm' ? formatWeight(Math.round(sum.bestValue), s.weightUnit)
    : sum.metric === 'distance' ? formatDistance(sum.bestValue, s.distanceUnit)
    : sum.metric === 'minutes' ? `${fmtInt(sum.bestValue)} min`
    : `${fmtInt(sum.bestValue)}${ex.timed ? ' s' : ' Wdh.'}`
  const typeText = ex.type === 'compound' ? 'Grundübung' : ex.type === 'isolation' ? 'Isolation' : ex.type === 'run' ? 'Ausdauer' : ex.timed ? 'Haltezeit' : 'Core'

  return (
    <Sheet open title={ex.name} onClose={onClose}>
      <div className="muted">{ex.group} · {typeText}</div>
      {sum.sessions === 0 ? (
        <div className="muted">Du hast diese Übung noch nicht trainiert.</div>
      ) : (
        <>
          <div className="stat-line">
            <div><span className="muted">Einheiten</span><strong>{sum.sessions}</strong></div>
            <div><span className="muted">Sätze</span><strong>{fmtInt(sum.sets)}</strong></div>
            <div><span className="muted">Bestwert</span><strong>{best}</strong></div>
            <div><span className="muted">Rekorde</span><strong>{sum.prs}</strong></div>
            {sum.bestPace > 0 && <div><span className="muted">Beste Pace</span><strong>{formatPace(sum.bestPace, s.distanceUnit)}</strong></div>}
          </div>
          {series.length > 1 && (
            <LineChart
              data={series.map((p) => ({ label: `${new Date(p.at).getDate()}.${new Date(p.at).getMonth() + 1}.`, value: p.value, pr: p.pr }))}
              color="var(--lime)"
              format={(v) => (sum.metric === 'oneRm' ? formatWeight(Math.round(v), s.weightUnit) : fmtInt(v))}
              summary={`Verlauf von ${ex.name}`}
            />
          )}
        </>
      )}
      {msg && <div role="alert" className="error-text">{msg}</div>}
      {ex.custom && (
        <div className="two-btns">
          <button className="btn-ghost" onClick={onEdit}>Bearbeiten</button>
          <button
            className="btn-ghost"
            onClick={async () => {
              const r = await deleteCustomExercise(db, ex.id)
              if (r === 'in-use') setMsg('Diese Übung hat Verlauf oder steht in einem Plan und kann nicht gelöscht werden. Nimm sie aus den Plänen, um sie auszublenden.')
              else onClose()
            }}
          >
            Löschen
          </button>
        </div>
      )}
    </Sheet>
  )
}
