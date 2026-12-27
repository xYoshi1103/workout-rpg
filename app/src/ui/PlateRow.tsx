import { useState, type CSSProperties } from 'react'
import { updateSettings } from '../db/settings'
import type { Settings } from '../db/types'
import { barFor, loadBar } from '../game/plates'
import { fmt } from '../lib/format'
import { Stepper } from './controls'
import { Sheet } from './Sheet'

/** Farbe und Höhe je Scheibe, angelehnt an Wettkampfscheiben */
const LOOK: Record<string, [string, number]> = {
  '45': ['#2f6bff', 34], '35': ['#f2c531', 31], '25': ['#e5484d', 34], '20': ['#2f6bff', 32], '15': ['#f2c531', 29],
  '10': ['#2fbf6b', 25], '5': ['#e9ecf5', 20], '2.5': ['#6b7194', 16], '1.25': ['#c3c9de', 13],
}
const USUAL = { kg: [20, 15, 10, 7.5], lb: [45, 35, 25, 15] }

/** Was auf jede Seite der Stange kommt. `total` in der angezeigten Einheit, Antippen ändert die Stange. */
export function PlateRow({ exerciseId, total, settings: s }: { exerciseId: string; total: number; settings: Settings }) {
  const [open, setOpen] = useState(false)
  const unit = s.weightUnit
  const bar = barFor(exerciseId, unit, s.barWeights)
  if (bar === null) return null
  const load = loadBar(total, bar, unit)
  const setBar = (v: number) => void updateSettings({ barWeights: { ...s.barWeights, [`${unit}:${exerciseId}`]: v } })
  const text = !load
    ? `Leichter als die Stange (${fmt(bar)} ${unit})`
    : !load.plates.length
      ? load.rest ? `Nur die Stange, ${fmt(load.rest)} ${unit} fehlen` : 'Nur die Stange'
      : `Pro Seite: ${load.plates.map((p) => p.toLocaleString('de-DE', { maximumFractionDigits: 2 })).join(' + ')}`
  return (
    <>
      <button type="button" className="plates" onClick={() => setOpen(true)} aria-label={`${text}. Stange ${fmt(bar)} ${unit}, ändern`}>
        <span className="plates-art" aria-hidden="true">
          <i className="plates-bar" />
          <i className="plates-collar" />
          {load?.plates.map((p, i) => (
            <i key={i} className="plate" style={{ '--c': LOOK[String(p)][0], height: LOOK[String(p)][1] } as CSSProperties} />
          ))}
        </span>
        <span className="plates-text num">
          <b>{text}</b>
          <small>{load?.rest && load.plates.length ? `${fmt(load.rest)} ${unit} gehen nicht auf` : `Stange ${fmt(bar)}`}</small>
        </span>
      </button>
      <Sheet open={open} title="Wie schwer ist die Stange?" onClose={() => setOpen(false)}>
        <div className="bar-choices">
          {USUAL[unit].map((v) => (
            <button key={v} type="button" className={v === bar ? 'btn-primary' : 'btn-ghost'} aria-pressed={v === bar} onClick={() => setBar(v)}>{fmt(v)} {unit}</button>
          ))}
        </div>
        <Stepper label="Eigenes Gewicht" value={bar} step={unit === 'kg' ? 0.5 : 1} min={0} max={unit === 'kg' ? 60 : 130} format={(v) => `${fmt(v)} ${unit}`} onChange={setBar} />
        <p className="muted" style={{ margin: 0 }}>Die App merkt sich das für diese Übung.</p>
        <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => setOpen(false)}>Fertig</button>
      </Sheet>
    </>
  )
}
