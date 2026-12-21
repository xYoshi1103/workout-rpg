import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EXERCISE_GROUPS, allExercises, getExercise, type Exercise } from '../config/exercises'
import { featureLevel, featureOpen } from '../game/rewards'
import { db } from '../db/db'
import { deleteCustomExercise, resetTemplate, saveTemplate, useCustomExercises, useTemplates } from '../db/library'
import type { Profile, Settings } from '../db/types'
import { useExerciseHistory } from '../db/workouts'
import { exerciseSeries, exerciseSummary, metricFor } from '../game/charts'
import { levelFromXp } from '../game/level'
import { addUnique, moveItem, removeAt, replaceAt } from '../game/library'
import { sessionRotation } from '../game/plan'
import { fmtInt, formatDistance, formatPace, formatWeight } from '../lib/format'
import { Choice } from '../ui/controls'
import { LineChart } from '../ui/Charts'
import { ExerciseForm } from '../ui/ExerciseForm'
import { Sheet } from '../ui/Sheet'
import { ExercisePicker } from './workout/ExercisePicker'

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
  const sessions = useMemo(() => [...new Set([...sessionRotation(s), ...(s.focus === 'gym' ? [] : ['Lauf'])])], [s])
  const data = useTemplates(sessions)
  const [picker, setPicker] = useState<{ session: string; replace: number | null } | null>(null)
  if (!data) return null

  const write = (session: string, list: string[]) => void saveTemplate(db, session, list)

  return (
    <>
      <p className="muted" style={{ margin: 0 }}>
        Das sind die Übungen, mit denen jede Einheit startet. Tausche aus, was dir nicht gefällt. Das gilt für alle künftigen Workouts, schon geloggte bleiben unberührt.
      </p>
      {sessions.map((session) => {
        const list = data.list[session]
        return (
          <section key={session} className="card plan-card" aria-label={session}>
            <div className="card-row">
              <strong style={{ fontSize: 18 }}>{session}</strong>
              {data.custom.has(session) && (
                <button className="btn-ghost small" onClick={() => void resetTemplate(db, session)}>Standard</button>
              )}
            </div>
            {list.length === 0 && <div className="muted">Noch keine Übungen.</div>}
            {list.map((id, i) => (
              <div className="plan-row" key={id}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{getExercise(id).name}</div>
                  <div className="muted" style={{ fontSize: 13 }}>{getExercise(id).group}</div>
                </div>
                <button className="icon-btn small" aria-label={`${getExercise(id).name} nach oben`} disabled={i === 0} onClick={() => write(session, moveItem(list, i, -1))}>↑</button>
                <button className="icon-btn small" aria-label={`${getExercise(id).name} nach unten`} disabled={i === list.length - 1} onClick={() => write(session, moveItem(list, i, 1))}>↓</button>
                <button className="btn-ghost small" onClick={() => setPicker({ session, replace: i })}>Ersetzen</button>
                <button className="icon-btn small" aria-label={`${getExercise(id).name} entfernen`} onClick={() => write(session, removeAt(list, i))}>✕</button>
              </div>
            ))}
            <button className="btn-ghost" onClick={() => setPicker({ session, replace: null })}>+ Übung hinzufügen</button>
          </section>
        )
      })}
      <ExercisePicker
        open={!!picker}
        title={picker?.replace != null ? 'Übung ersetzen durch' : 'Übung hinzufügen'}
        taken={picker ? data.list[picker.session] : []}
        onClose={() => setPicker(null)}
        onPick={(id) => {
          if (!picker) return
          const list = data.list[picker.session]
          write(picker.session, picker.replace != null ? replaceAt(list, picker.replace, id) : addUnique(list, id))
          setPicker(null)
        }}
      />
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
