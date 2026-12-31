import { useEffect, useState } from 'react'
import { deleteBody, saveBody } from '../db/body'
import type { BodyRecord, Settings } from '../db/types'
import { BODY_RANGE, parseNumber, type BodyKind } from '../game/body'
import { bodyShown, bodyStored, bodyText, bodyUnit } from '../lib/bodyText'
import { dateOfDay, dayNumber } from '../lib/date'
import { fmt } from '../lib/format'
import { Sheet } from './Sheet'

const KINDS: ReadonlyArray<{ kind: BodyKind; label: string }> = [{ kind: 'weight', label: 'Gewicht' }, { kind: 'waist', label: 'Bauchumfang' }]
const iso = (day: number) => {
  const d = dateOfDay(day), p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
const read = (r: BodyRecord | undefined, kind: BodyKind) => (kind === 'weight' ? r?.weightKg : r?.waistCm)

/** Werte eintragen oder ändern. Eins von beiden reicht. */
export function BodySheet({ open, edit, list, today, settings: s, onClose }: {
  open: boolean
  /** Bestehender Eintrag, sonst ein neuer für heute */
  edit?: BodyRecord
  list: readonly BodyRecord[]
  today: number
  settings: Settings
  onClose: () => void
}) {
  const [day, setDay] = useState(today)
  const [text, setText] = useState<Record<BodyKind, string>>({ weight: '', waist: '' })
  const [error, setError] = useState<string | null>(null)

  const fill = (r: BodyRecord | undefined) => {
    const one = (kind: BodyKind) => { const v = read(r, kind); return v ? fmt(bodyShown(kind, v, s)) : '' }
    setText({ weight: one('weight'), waist: one('waist') })
  }
  useEffect(() => {
    if (!open) return
    const d = edit?.day ?? today
    setDay(d)
    setError(null)
    fill(edit ?? list.find((r) => r.day === d))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, edit])

  const pickDay = (value: string) => {
    if (!value) return
    const d = Math.min(today, dayNumber(new Date(`${value}T12:00`)))
    setDay(d)
    // Gibt es dort schon einen Eintrag, wird er gezeigt und nicht still überschrieben
    const there = list.find((r) => r.day === d)
    if (there && d !== edit?.day) fill(there)
  }
  const last = (kind: BodyKind) => { const r = [...list].reverse().find((x) => read(x, kind) && x.day !== day); return r && read(r, kind) }

  const save = () => {
    const out: Partial<Record<BodyKind, number>> = {}
    for (const { kind, label } of KINDS) {
      if (!text[kind].trim()) continue
      const n = parseNumber(text[kind]), v = n == null ? 0 : bodyStored(kind, n, s)
      const [lo, hi] = BODY_RANGE[kind]
      if (n == null || v < lo || v > hi) return setError(`${label} bitte zwischen ${bodyText(kind, lo, s)} und ${bodyText(kind, hi, s)} eintragen.`)
      out[kind] = v
    }
    if (!out.weight && !out.waist) return setError('Trag mindestens einen Wert ein.')
    void saveBody({ day, ...(out.weight && { weightKg: out.weight }), ...(out.waist && { waistCm: out.waist }) }, edit?.day)
    onClose()
  }

  return (
    <Sheet open={open} title={edit ? 'Eintrag ändern' : 'Werte eintragen'} onClose={onClose}>
      <form className="body-form" onSubmit={(e) => { e.preventDefault(); save() }}>
        <div className="body-fields">
          {KINDS.map(({ kind, label }) => {
            const old = last(kind)
            return (
              <label key={kind}>
                <span>{label}</span>
                <span className="body-field">
                  <input
                    type="text" inputMode="decimal" autoComplete="off" value={text[kind]} maxLength={6} placeholder="–"
                    onChange={(e) => { setText({ ...text, [kind]: e.target.value }); setError(null) }}
                  />
                  <i>{bodyUnit(kind, s)}</i>
                </span>
                <small className="num">{old ? `zuletzt ${bodyText(kind, old, s)}` : 'freiwillig'}</small>
              </label>
            )
          })}
        </div>
        <label className="body-day"><span>Tag</span><input type="date" className="text-input" value={iso(day)} max={iso(today)} onChange={(e) => pickDay(e.target.value)} /></label>
        {error && <p className="error-text" role="alert">{error}</p>}
        <p className="muted">Am besten morgens vor dem Essen. Das Maßband liegt locker auf Höhe des Bauchnabels, du atmest normal aus.</p>
        <button type="submit" className="btn-primary">Speichern</button>
        {edit && <button type="button" className="btn-ghost" onClick={() => { void deleteBody(edit.day); onClose() }}>Eintrag löschen</button>}
        <button type="button" className="btn-ghost" onClick={onClose}>Abbrechen</button>
      </form>
    </Sheet>
  )
}
