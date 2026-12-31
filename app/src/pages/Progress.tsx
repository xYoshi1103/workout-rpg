import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getExercise } from '../config/exercises'
import { db } from '../db/db'
import { usePhotos } from '../db/photos'
import { useProgram } from '../db/program'
import type { Settings } from '../db/types'
import { lifts, type Lift } from '../game/lifts'
import { dateOfDay } from '../lib/date'
import { fmt, formatDistance, formatWeight } from '../lib/format'
import { ExerciseDetail } from '../ui/ExerciseDetail'
import { Icon } from '../ui/Icon'
import { PhotoImage } from '../ui/PhotoImage'

function Spark({ points }: { points: number[] }) {
  const list = points.slice(-12)
  const lo = Math.min(...list), hi = Math.max(...list)
  const at = list.map((v, k) => [list.length > 1 ? (k / (list.length - 1)) * 88 + 4 : 48, hi > lo ? 30 - ((v - lo) / (hi - lo)) * 26 : 17])
  return (
    <svg viewBox="0 0 96 34" aria-hidden="true">
      <polyline points={at.map((p) => p.join(' ')).join(' ')} fill="none" stroke="var(--cyan)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={at[at.length - 1][0]} cy={at[at.length - 1][1]} r="4" fill="var(--cyan)" />
    </svg>
  )
}

export function ProgressPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const program = useProgram()
  const sets = useLiveQuery(() => db.sets.toArray(), [])
  const photos = usePhotos()
  const [open, setOpen] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  if (!sets || !photos || program === undefined) return null

  const from = program ? dateOfDay(program.start.day).setHours(0, 0, 0, 0) : 0
  const since = lifts(sets, from)
  const known = new Set(since.map((x) => x.id))
  const older = program ? lifts(sets).filter((x) => !known.has(x.id)) : []
  const text = (l: Lift, v: number) => l.unit === 'kg' ? formatWeight(v, s.weightUnit) : l.unit === 'km' ? formatDistance(v, s.distanceUnit) : `${fmt(v)} ${l.unit === 'reps' ? 'Wdh.' : l.unit === 'sec' ? 's' : 'min'}`
  const row = (l: Lift) => (
    <button key={l.id} type="button" className="lift" onClick={() => setOpen(l.id)}>
      <strong lang="de">{getExercise(l.id).name}</strong>
      <Spark points={l.points} />
      <b className="num">{text(l, l.now)}{l.gain > 0 ? <em>+{text(l, l.gain)}</em> : l.points.length === 1 ? <small>erstes Mal</small> : null}</b>
    </button>
  )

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

      <h2>{program ? 'Seit Programmstart' : 'Deine Übungen'}</h2>
      {since.length === 0 && <p className="muted" style={{ margin: 0 }}>Nach deinem ersten Training siehst du hier, wie du stärker wirst.</p>}
      <div className="lifts">{since.map(row)}</div>
      {older.length > 0 && (all
        ? <><h2>Davor</h2><div className="lifts">{older.map(row)}</div></>
        : <button className="btn-ghost" onClick={() => setAll(true)}>{older.length === 1 ? 'Eine frühere Übung' : `${older.length} frühere Übungen`} zeigen</button>)}
      {open && <ExerciseDetail key={open} ex={getExercise(open)} s={s} onClose={() => setOpen(null)} />}
    </div>
  )
}
