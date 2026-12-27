import { useState } from 'react'
import { getExercise } from '../config/exercises'
import { SETPLAN } from '../config/muscles'
import type { Settings } from '../db/types'
import { addUnique, moveItem, removeAt, replaceAt } from '../game/library'
import { fallbackSets, isCardio, isOpen, minutesOf, planMinutes, type PlanItem } from '../game/setplan'
import { ExercisePicker } from '../pages/workout/ExercisePicker'
import { Stepper } from './controls'
import { MinutesSlider } from './MinutesSlider'
import { Sheet } from './Sheet'

const setsText = (n: number) => `${n} ${n === 1 ? 'Satz' : 'Sätze'}`
/** "4 Sätze" oder bei Cardio "15 min" */
export const amountText = (x: PlanItem) => (isOpen(x) ? 'offen' : isCardio(x.id) ? `${minutesOf(x)} min` : setsText(x.sets))
/** "14 Sätze · etwa 45 min" */
export const planSummary = (items: readonly PlanItem[], s: Settings) => {
  const sets = items.reduce((a, x) => a + (isCardio(x.id) ? 0 : x.sets), 0)
  const time = items.some(isOpen) ? 'Cardio offen' : `etwa ${planMinutes(items, s.restSeconds)} min`
  return `${sets ? `${setsText(sets)} · ` : ''}${time}`
}

/** Übungsliste mit Sätzen. Antippen öffnet alles zum Ändern. */
export function PlanEditor({ items, settings: s, onChange }: { items: PlanItem[]; settings: Settings; onChange: (items: PlanItem[]) => void }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [picker, setPicker] = useState<'add' | 'replace' | null>(null)
  const at = items.findIndex((x) => x.id === openId)
  const cur = at >= 0 ? items[at] : null
  const ids = items.map((x) => x.id)

  /** Neue Reihenfolge oder Auswahl. Bekannte Übungen behalten ihre Sätze, ein Ersatz übernimmt `take`. */
  const apply = (next: string[], take?: number) =>
    onChange(next.map((id) => items.find((x) => x.id === id) ?? { id, sets: isCardio(id) ? 1 : take ?? fallbackSets(id) }))

  return (
    <>
      {items.length > 0 && <div className="muted">{planSummary(items, s)}</div>}
      <div className="plan-list">
        {items.length === 0 && <div className="muted">Noch keine Übungen.</div>}
        {items.map((x) => (
          <button key={x.id} type="button" className="picker-item" onClick={() => setOpenId(x.id)} aria-label={`${getExercise(x.id).name}, ${amountText(x)}, ändern`}>
            <span>{getExercise(x.id).name}</span>
            <span className="muted plan-sets">{amountText(x)} ›</span>
          </button>
        ))}
      </div>
      <button className="btn-ghost" onClick={() => setPicker('add')}>+ Übung hinzufügen</button>

      <Sheet open={!!cur && !picker} title={cur ? getExercise(cur.id).name : ''} onClose={() => setOpenId(null)}>
        {cur && (
          <>
            {isCardio(cur.id) ? (
              <MinutesSlider label="Minuten" open value={minutesOf(cur)} onChange={(n) => onChange(items.map((x) => (x.id === cur.id ? { ...x, min: n } : x)))} />
            ) : (
            <Stepper label="Sätze" value={cur.sets} step={1} min={1} max={SETPLAN.handMax} format={String} onChange={(n) => onChange(items.map((x) => (x.id === cur.id ? { ...x, sets: n } : x)))} />
            )}
            <div className="two-btns">
              <button className="btn-ghost" disabled={at === 0} onClick={() => apply(moveItem(ids, at, -1))}>↑ Früher</button>
              <button className="btn-ghost" disabled={at === items.length - 1} onClick={() => apply(moveItem(ids, at, 1))}>↓ Später</button>
            </div>
            <button className="btn-ghost" onClick={() => setPicker('replace')}>Durch andere Übung ersetzen</button>
            <button className="btn-ghost" onClick={() => { apply(removeAt(ids, at)); setOpenId(null) }}>Aus dem Plan nehmen</button>
            <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => setOpenId(null)}>Fertig</button>
          </>
        )}
      </Sheet>

      <ExercisePicker
        open={!!picker}
        title={picker === 'replace' ? 'Übung ersetzen durch' : 'Übung hinzufügen'}
        similarTo={picker === 'replace' ? openId ?? undefined : undefined}
        taken={ids}
        onClose={() => setPicker(null)}
        onPick={(id) => {
          if (picker === 'replace' && cur) apply(replaceAt(ids, at, id), isCardio(cur.id) ? undefined : cur.sets)
          else apply(addUnique(ids, id))
          setPicker(null)
          setOpenId(null)
        }}
      />
    </>
  )
}
