import { useMemo, useState } from 'react'
import { allExercises, getExercise } from '../../config/exercises'
import { trainsOf } from '../../config/muscles'
import { useCustomExercises } from '../../db/library'
import { Sheet } from '../../ui/Sheet'

export function ExercisePicker(props: {
  open: boolean
  taken: string[]
  title?: string
  /** Übungen für denselben Muskel zuerst zeigen */
  similarTo?: string
  onPick: (id: string) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const custom = useCustomExercises()
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const all = allExercises().filter((x) => !needle || x.name.toLowerCase().includes(needle) || x.group.toLowerCase().includes(needle))
    if (!props.similarTo) return all
    const main = trainsOf(getExercise(props.similarTo)).main
    const cardio = getExercise(props.similarTo).type === 'run'
    const near = (x: (typeof all)[number]) => (cardio && x.type === 'run') || trainsOf(x).main.some((m) => main.includes(m))
    return [...all.filter((x) => near(x) && x.id !== props.similarTo), ...all.filter((x) => !near(x))]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, custom, props.similarTo])

  return (
    <Sheet open={props.open} title={props.title ?? 'Übung hinzufügen'} onClose={props.onClose}>
      <input
        className="text-input"
        placeholder="Suchen, z. B. Brust oder Kniebeuge"
        aria-label="Übung suchen"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="picker-list">
        {list.map((x) => (
          <button key={x.id} type="button" className="picker-item" onClick={() => { props.onPick(x.id); setQ('') }}>
            <span>{x.name}</span>
            <span className="muted" style={{ fontSize: 13 }}>
              {props.taken.includes(x.id) ? 'schon dabei · ' : ''}{x.group}
            </span>
          </button>
        ))}
        {list.length === 0 && <div className="muted">Nichts gefunden.</div>}
      </div>
    </Sheet>
  )
}
