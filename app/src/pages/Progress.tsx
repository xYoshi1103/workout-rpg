import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getExercise } from '../config/exercises'
import { useBody } from '../db/body'
import { db } from '../db/db'
import { useMuscleWeek } from '../db/muscles'
import { usePhotos } from '../db/photos'
import { useProgram } from '../db/program'
import { recapPath, useRecaps } from '../db/recap'
import type { Settings } from '../db/types'
import { bodyPoints, trend } from '../game/body'
import { lifts, type Lift } from '../game/lifts'
import { programOf } from '../game/program'
import { bodyText } from '../lib/bodyText'
import { dateOfDay } from '../lib/date'
import { setWords, valueText } from '../lib/liftText'
import { Icon } from '../ui/Icon'
import { MuscleFigure } from '../ui/MuscleFigure'
import { PhotoImage } from '../ui/PhotoImage'
import { Spark } from '../ui/Spark'

export function ProgressPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const program = useProgram()
  const sets = useLiveQuery(() => db.sets.toArray(), [])
  const photos = usePhotos()
  const body = useBody()
  const recap = useRecaps()?.[0]
  const muscles = useMuscleWeek(s.goal)
  const [all, setAll] = useState(false)
  if (!sets || !photos || !body || !muscles || program === undefined) return null

  const from = program ? dateOfDay(program.start.day).setHours(0, 0, 0, 0) : 0
  const since = lifts(sets, from)
  const known = new Set(since.map((x) => x.id))
  const ever = lifts(sets)
  const older = program ? ever.filter((x) => !known.has(x.id)) : []
  const row = (l: Lift) => (
    <button key={l.id} type="button" className="lift" onClick={() => nav(`/uebung/${l.id}`)}>
      <strong lang="de">{getExercise(l.id).name}</strong>
      <Spark points={l.points} />
      <b className="num">{valueText(l.unit, l.now, s)}{l.gain > 0 ? <em>+{valueText(l.unit, l.gain, s)}</em> : l.points.length === 1 ? <small>erstes Mal</small> : null}</b>
    </button>
  )

  const records = ever.flatMap((l) => l.days.filter((d) => d.record)).sort((a, b) => b.at - a.at)

  const worked = muscles.filter((m) => m.sets > 0).length
  const weight = bodyPoints(body, 'weight'), waist = bodyPoints(body, 'waist')
  const curve = weight.length ? weight : waist
  const poses = photos.filter((p) => p.pose === (photos.find((x) => x.pose === 'front') ?? photos[0])?.pose)
  const first = poses[0], last = poses[poses.length - 1]
  const newest = photos.reduce((a, p) => Math.max(a, p.takenAt), 0)
  const weeksAgo = Math.floor((Date.now() - newest) / (7 * 86400000))
  const photoText = !photos.length ? 'Wenn du magst, mach ein Vorher-Foto. Es bleibt nur auf diesem Handy.'
    : weeksAgo >= 2 ? `Dein letztes ist ${weeksAgo} Wochen her. Wenn du magst, mach ein neues.`
    : weeksAgo === 1 ? 'Dein letztes Foto ist eine Woche her.' : 'Dein neuestes Foto ist aus dieser Woche.'

  return (
    <div className="app">
      <header className="page-top"><h1>Fortschritt</h1></header>
      <button type="button" className="photo-link" onClick={() => nav('/fotos')}>
        <span className="duo">
          {first ? <><PhotoImage photo={first} />{last !== first && <PhotoImage photo={last} className="right" />}</> : <Icon name="camera" size={38} />}
        </span>
        <span><strong>Vorher und nachher</strong><small>{photoText}</small></span>
      </button>

      <button type="button" className="mu-link" onClick={() => nav('/muskeln')}>
        <span><strong>Deine Woche</strong><small>{worked ? `${worked} von ${muscles.length} Muskeln haben schon gearbeitet` : 'Sieh, welche Muskeln du trainierst'}</small></span>
        <MuscleFigure heat={Object.fromEntries(muscles.map((m) => [m.id, m.heat]))} figure={s.figure} width={300} reduce={s.reduceMotion} />
        <Icon name="next" />
      </button>

      {recap && (
        <button type="button" className="rec-link recap-link" onClick={() => nav(recapPath(recap))}>
          <span><strong>{recap.kind === 'full' ? 'Dein Rückblick' : 'Rückblick zur Halbzeit'}</strong><small>{programOf(recap.id).name}, {recap.kind === 'full' ? `alle ${programOf(recap.id).weeks} Wochen` : `Woche 1 bis ${Math.floor(programOf(recap.id).weeks / 2)}`}</small></span>
          <Icon name="next" />
        </button>
      )}

      <button type="button" className="rec-link body-link" onClick={() => nav('/koerper')}>
        <span><strong>Gewicht und Bauch</strong><small className="num">{curve.length
          ? [weight.length && bodyText('weight', weight[weight.length - 1].value, s), waist.length && `Bauch ${bodyText('waist', waist[waist.length - 1].value, s)}`].filter(Boolean).join(', ')
          : 'Wenn du magst, trag deine Werte ein'}</small></span>
        {curve.length > 1 && <Spark points={trend(curve)} color="var(--cyan)" />}<Icon name="next" />
      </button>

      {ever.length > 0 && (
        <button type="button" className="rec-link" onClick={() => nav('/rekorde')}>
          <b className="num">{records.length || ever.length}</b>
          <span><strong>{records.length ? (records.length === 1 ? 'Rekord' : 'Rekorde') : ever.length === 1 ? 'Bestwert' : 'Bestwerte'}</strong><small>{records.length ? `Zuletzt ${getExercise(records[0].set.exerciseId).name}: ${setWords(records[0].set, s)}` : 'Sieh, was für deinen ersten Rekord reicht'}</small></span>
          <Icon name="next" />
        </button>
      )}

      <h2>{program ? 'Seit Programmstart' : 'Deine Übungen'}</h2>
      {since.length === 0 && <p className="muted" style={{ margin: 0 }}>Nach deinem ersten Training siehst du hier, wie du stärker wirst.</p>}
      <div className="lifts">{since.map(row)}</div>
      {older.length > 0 && (all
        ? <><h2>Davor</h2><div className="lifts">{older.map(row)}</div></>
        : <button className="btn-ghost" onClick={() => setAll(true)}>{older.length === 1 ? 'Eine frühere Übung' : `${older.length} frühere Übungen`} zeigen</button>)}
    </div>
  )
}
