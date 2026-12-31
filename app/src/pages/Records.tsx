import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getExercise } from '../config/exercises'
import { db } from '../db/db'
import type { Settings } from '../db/types'
import { lifts, type Lift } from '../game/lifts'
import { fmtInt } from '../lib/format'
import { nextRecord, setWords, shortDay, valueText } from '../lib/liftText'
import { Icon } from '../ui/Icon'

const MONTH = 28 * 86400000
const percent = (l: Lift) => (l.bestGain / l.points[0]) * 100

/** Bestenliste: der Bestwert jeder Übung, die Steigerung und was für den nächsten Rekord reicht */
export function RecordsPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const sets = useLiveQuery(() => db.sets.toArray(), [])
  const [by, setBy] = useState<'gain' | 'new'>('gain')
  if (!sets) return null
  const all = lifts(sets)
  const records = all.flatMap((l) => l.days.filter((d) => d.record))
  const recent = records.filter((d) => d.at > Date.now() - MONTH).length
  const list = [...all].sort((a, b) => (by === 'gain' ? percent(b) - percent(a) : 0) || b.best.at - a.best.at)

  return (
    <div className="app">
      <header className="tr-top">
        <button type="button" className="icon-plain" aria-label="Zurück" onClick={() => nav('/fortschritt')}><Icon name="back" /></button>
        <h2>Deine Rekorde</h2>
        <span className="icon-plain" aria-hidden="true" />
      </header>
      {all.length === 0 ? <p className="muted" style={{ margin: 0 }}>Nach deinem ersten Training stehen hier deine Bestwerte.</p> : (
        <>
          <div className="rec-sum">
            <div><b className="num">{fmtInt(records.length)}</b><span>{records.length === 1 ? 'Rekord' : 'Rekorde'} insgesamt</span></div>
            <div><b className="num">{fmtInt(recent)}</b><span>in den letzten 4 Wochen</span></div>
          </div>
          <div className="seg" role="group" aria-label="Sortieren">
            <button type="button" aria-pressed={by === 'gain'} onClick={() => setBy('gain')}>Größte Steigerung</button>
            <button type="button" aria-pressed={by === 'new'} onClick={() => setBy('new')}>Neueste</button>
          </div>
          <ol className="rec-list">
            {list.map((l, k) => (
              <li key={l.id}>
                <button type="button" onClick={() => nav(`/uebung/${l.id}`)}>
                  <i className={`num ${by === 'gain' && k < 3 && l.bestGain > 0 ? 'top' : ''}`} aria-hidden="true">{k + 1}</i>
                  <span className="rec-name"><strong lang="de">{getExercise(l.id).name}</strong><small>{l.days.length === 1 ? 'Erstes Mal' : 'Geschafft'} am {shortDay(l.best.at)}</small></span>
                  <span className="rec-val num"><b>{setWords(l.best.set, s)}</b>{l.bestGain > 0 && <em>+{valueText(l.unit, l.bestGain, s)}</em>}</span>
                  <span className="rec-next">Nächster Rekord: <b className="num">{nextRecord(l, s)}</b></span>
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
