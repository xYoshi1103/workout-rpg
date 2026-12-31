import { useState } from 'react'
import type { Exercise } from '../config/exercises'
import { db } from '../db/db'
import { deleteCustomExercise } from '../db/library'
import type { Settings } from '../db/types'
import { useExerciseHistory } from '../db/workouts'
import { exerciseSeries, exerciseSummary, metricFor } from '../game/charts'
import { fmtInt, formatDistance, formatPace, formatWeight } from '../lib/format'
import { LineChart } from './Charts'
import { Sheet } from './Sheet'

/** Verlauf und Rekorde einer Übung */
export function ExerciseDetail({ ex, s, onClose, onEdit }: { ex: Exercise; s: Settings; onClose: () => void; onEdit?: () => void }) {
  const history = useExerciseHistory(ex.id)
  const [msg, setMsg] = useState<string | null>(null)
  const work = history ?? []
  const sum = exerciseSummary(work)
  const series = exerciseSeries(work, metricFor(ex.id))
  const best =
    sum.metric === 'oneRm' ? formatWeight(Math.round(sum.bestValue), s.weightUnit)
    : sum.metric === 'distance' ? formatDistance(sum.bestValue, s.distanceUnit)
    : sum.metric === 'minutes' ? `${fmtInt(sum.bestValue)} min`
    : `${fmtInt(sum.bestValue)}${ex.timed ? ' s' : ' Wdh.'}`
  const typeText = ex.type === 'compound' ? 'Grundübung' : ex.type === 'isolation' ? 'Isolation' : ex.type === 'run' ? 'Ausdauer' : ex.timed ? 'Haltezeit' : 'Core'

  return (
    <Sheet open title={ex.name} onClose={onClose}>
      <div className="muted">{ex.group}, {typeText}</div>
      {sum.sessions === 0 ? (
        <div className="muted">Du hast diese Übung noch nicht trainiert.</div>
      ) : (
        <>
          <div className="stat-line">
            <div><span className="muted">Einheiten</span><strong>{sum.sessions}</strong></div>
            <div><span className="muted">Sätze</span><strong>{fmtInt(sum.sets)}</strong></div>
            <div><span className="muted">Bestwert</span><strong>{best}</strong></div>
            <div><span className="muted">Rekorde</span><strong>{sum.prs}</strong></div>
            {sum.bestPace > 0 && <div><span className="muted">Beste Pace</span><strong>{formatPace(sum.bestPace, s.distanceUnit)}</strong></div>}
          </div>
          {series.length > 1 && (
            <LineChart
              data={series.map((p) => ({ label: `${new Date(p.at).getDate()}.${new Date(p.at).getMonth() + 1}.`, value: p.value, pr: p.pr }))}
              color="var(--lime)"
              format={(v) => (sum.metric === 'oneRm' ? formatWeight(Math.round(v), s.weightUnit) : fmtInt(v))}
              summary={`Verlauf von ${ex.name}`}
            />
          )}
        </>
      )}
      {msg && <div role="alert" className="error-text">{msg}</div>}
      {ex.custom && (
        <div className="two-btns">
          <button className="btn-ghost" onClick={onEdit}>Bearbeiten</button>
          <button
            className="btn-ghost"
            onClick={async () => {
              const r = await deleteCustomExercise(db, ex.id)
              if (r === 'in-use') setMsg('Diese Übung hat Verlauf oder steht in einem Plan und kann nicht gelöscht werden. Nimm sie aus den Plänen, um sie auszublenden.')
              else onClose()
            }}
          >
            Löschen
          </button>
        </div>
      )}
    </Sheet>
  )
}
