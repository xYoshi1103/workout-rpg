import { useMemo, useState } from 'react'
import { EXERCISES } from '../../config/exercises'
import { Sheet } from '../../ui/Sheet'

export function ExercisePicker(props: {
  open: boolean
  taken: string[]
  onPick: (id: string) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return EXERCISES.filter((x) => !needle || x.name.toLowerCase().includes(needle) || x.group.toLowerCase().includes(needle))
  }, [q])

  return (
    <Sheet open={props.open} title="Übung hinzufügen" onClose={props.onClose}>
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
