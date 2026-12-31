import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useBody } from '../db/body'
import type { BodyRecord, Settings } from '../db/types'
import { useToday } from '../db/workouts'
import { bodyNote, bodyPoints, trend, type BodyKind } from '../game/body'
import { bodyChange, bodyShown, bodyText, bodyUnit } from '../lib/bodyText'
import { dateOfDay } from '../lib/date'
import { fmt } from '../lib/format'
import { longDay, shortDay } from '../lib/liftText'
import { BodyChart } from '../ui/BodyChart'
import { BodySheet } from '../ui/BodySheet'
import { Icon } from '../ui/Icon'

const at = (day: number) => dateOfDay(day).getTime()

/** Gewicht und Bauchumfang: freiwillig, ohne Ziel und ohne Bewertung */
export function BodyPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const today = useToday()
  const list = useBody()
  const [picked, setPicked] = useState<BodyKind | null>(null)
  const [sheet, setSheet] = useState<{ edit?: BodyRecord } | null>(null)
  const [all, setAll] = useState(false)
  if (!list) return null

  const kind = picked ?? (bodyPoints(list, 'weight').length || !list.length ? 'weight' : 'waist')
  const points = bodyPoints(list, kind)
  const line = trend(points)
  const last = points[points.length - 1]
  const note = bodyNote(list)
  const rows = [...list].reverse()

  return (
    <div className="app">
      <header className="tr-top">
        <button type="button" className="icon-plain" aria-label="Zurück" onClick={() => nav('/fortschritt')}><Icon name="back" /></button>
        <h2>Gewicht und Bauch</h2>
        <span className="icon-plain" aria-hidden="true" />
      </header>

      {!list.length ? (
        <section className="body-empty">
          <h1>Mehr als eine Zahl auf der Waage</h1>
          <p className="muted">Trag ein, was du magst und wann du magst. Muskeln wiegen auch etwas: Oft bleibt das Gewicht gleich, während der Bauch schmaler wird. Beides zusammen zeigt dir, was sich wirklich tut.</p>
          <p className="muted">Die Werte bleiben nur auf diesem Handy.</p>
        </section>
      ) : (
        <>
          <div className="seg" role="group" aria-label="Was zeigen">
            <button type="button" aria-pressed={kind === 'weight'} onClick={() => setPicked('weight')}>Gewicht</button>
            <button type="button" aria-pressed={kind === 'waist'} onClick={() => setPicked('waist')}>Bauchumfang</button>
          </div>
          {last ? (
            <>
              <div className="lh-top">
                <div><span className="muted">Zuletzt</span><b className="num">{fmt(bodyShown(kind, last.value, s))} <small>{bodyUnit(kind, s)}</small></b></div>
                {points.length > 1 && <span className="body-change num">{bodyChange(kind, line[line.length - 1] - line[0], s)} seit {shortDay(at(points[0].day))}</span>}
              </div>
              <BodyChart key={kind} kind={kind} points={points} settings={s} label={kind === 'weight' ? 'Gewicht' : 'Bauchumfang'} />
              {points.length > 2 && <p className="muted body-about">Die Linie zeigt den Trend, die Punkte sind deine Messungen. {kind === 'weight' ? 'Ein bis zwei Kilo auf und ab von Tag zu Tag sind normal.' : 'Ein Zentimeter mehr oder weniger ist oft nur das Maßband.'}</p>}
            </>
          ) : <p className="muted" style={{ margin: 0 }}>{kind === 'weight' ? 'Noch kein Gewicht eingetragen.' : 'Noch kein Bauchumfang eingetragen.'}</p>}
          {note.kind && (
            <section className="body-note">
              <strong>{note.kind === 'leaner' ? 'Die Waage steht still, dein Körper nicht' : 'Mehr Gewicht, aber nicht am Bauch'}</strong>
              <span>{note.kind === 'leaner'
                ? `Dein Gewicht ist fast gleich, dein Bauch aber ${bodyText('waist', -note.waistCm, s)} schmaler. Das spricht für weniger Fett und mehr Muskeln.`
                : `Du wiegst ${bodyText('weight', note.weightKg, s)} mehr, dein Bauch ist dabei nicht breiter geworden. Das spricht für Muskeln.`}</span>
            </section>
          )}
        </>
      )}

      <button className="btn-primary" onClick={() => setSheet({})}>{list.length ? 'Werte eintragen' : 'Ersten Wert eintragen'}</button>

      {rows.length > 0 && (
        <section>
          <h3>Deine Einträge</h3>
          <div className="body-list">
            {(all ? rows : rows.slice(0, 6)).map((r) => (
              <button key={r.day} type="button" onClick={() => setSheet({ edit: r })} aria-label={`Eintrag vom ${longDay(at(r.day))} ändern`}>
                <span className="muted">{longDay(at(r.day))}</span>
                <span className="num">{[r.weightKg && bodyText('weight', r.weightKg, s), r.waistCm && bodyText('waist', r.waistCm, s)].filter(Boolean).join(' · ')}</span>
                <Icon name="next" size={18} />
              </button>
            ))}
          </div>
          {rows.length > 6 && !all && <button className="btn-ghost" onClick={() => setAll(true)}>Alle {rows.length} Einträge zeigen</button>}
        </section>
      )}
      <BodySheet open={!!sheet} edit={sheet?.edit} list={list} today={today} settings={s} onClose={() => setSheet(null)} />
    </div>
  )
}
