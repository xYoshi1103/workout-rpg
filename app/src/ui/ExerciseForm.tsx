import { useState } from 'react'
import { EXERCISE_GROUPS, type Exercise } from '../config/exercises'
import { db } from '../db/db'
import { saveCustomExercise, usedExerciseNames } from '../db/library'
import type { WeightUnit } from '../db/types'
import { draftToExercise, emptyDraft, exerciseToDraft, makeExerciseId, validateDraft, type ExerciseDraft } from '../game/library'
import { fromDisplayWeight, toDisplayWeight } from '../lib/format'
import { allExercises } from '../config/exercises'
import { Choice, Toggle } from './controls'
import { Sheet } from './Sheet'

const TYPE_LABEL = { compound: 'Grundübung', isolation: 'Isolation', core: 'Core' } as const

/** Eigene Übung anlegen oder bearbeiten. Beim Bearbeiten bleibt die ID gleich, der Verlauf bleibt erhalten. */
export function ExerciseForm(props: { open: boolean; existing?: Exercise; unit: WeightUnit; onClose: () => void; onSaved?: (id: string) => void }) {
  const { existing, unit } = props
  const [draft, setDraft] = useState<ExerciseDraft>(() => (existing ? exerciseToDraft(existing) : emptyDraft()))
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof ExerciseDraft>(k: K, v: ExerciseDraft[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const num = (k: 'stepKg' | 'startKg' | 'bodyKg') => ({
    inputMode: 'decimal' as const,
    type: 'number' as const,
    className: 'text-input',
    min: 0,
    step: 'any' as const,
    value: String(Math.round(toDisplayWeight(draft[k], unit) * 10) / 10),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k, fromDisplayWeight(Math.max(0, Number(e.target.value) || 0), unit)),
  })

  async function save() {
    const err = validateDraft(draft, usedExerciseNames(existing?.id))
    if (err) return setError(err)
    const id = existing?.id ?? makeExerciseId(draft.name, new Set(allExercises().map((x) => x.id)))
    await saveCustomExercise(db, draftToExercise(id, draft))
    props.onSaved?.(id)
    props.onClose()
  }

  return (
    <Sheet open={props.open} title={existing ? 'Übung bearbeiten' : 'Eigene Übung'} onClose={props.onClose}>
      <label className="field">
        <span className="muted">Name</span>
        <input className="text-input" value={draft.name} maxLength={40} onChange={(e) => set('name', e.target.value)} placeholder="z. B. Kabelzug seitlich" />
      </label>
      <label className="field">
        <span className="muted">Muskelgruppe</span>
        <select className="text-input" value={draft.group} onChange={(e) => set('group', e.target.value as ExerciseDraft['group'])}>
          {EXERCISE_GROUPS.filter((g) => g !== 'Ausdauer').map((g) => <option key={g}>{g}</option>)}
        </select>
      </label>
      <div className="field">
        <span className="muted">Art (bestimmt, wie stark sie in Kraft zählt)</span>
        <Choice
          label="Art"
          cols={3}
          value={draft.type}
          onChange={(v) => set('type', v)}
          options={(['compound', 'isolation', 'core'] as const).map((v) => ({ value: v, label: TYPE_LABEL[v] }))}
        />
      </div>
      {draft.type === 'core' && (
        <Toggle label="Haltezeit statt Wiederholungen" hint="Für Planks, Dehnungen und Ähnliches" checked={draft.timed} onChange={(v) => set('timed', v)} />
      )}
      {!(draft.type === 'core' && draft.timed) && (
        <>
          <label className="field">
            <span className="muted">Startgewicht ({unit}), 0 für Körpergewicht</span>
            <input {...num('startKg')} />
          </label>
          <label className="field">
            <span className="muted">Schrittweite der +/- Tasten ({unit})</span>
            <input {...num('stepKg')} />
          </label>
          <label className="field">
            <span className="muted">Bewegter Körperanteil ({unit}), nur bei Körpergewichtsübungen</span>
            <input {...num('bodyKg')} />
          </label>
        </>
      )}
      {error && <div role="alert" className="error-text">{error}</div>}
      <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => void save()}>Speichern</button>
    </Sheet>
  )
}
