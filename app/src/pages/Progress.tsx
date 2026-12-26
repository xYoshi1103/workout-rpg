import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getExercise } from '../config/exercises'
import { useExerciseHistory } from '../db/workouts'
import { STANDARDS } from '../config/standards'
import { updateSettings } from '../db/settings'
import { standardFor } from '../game/standards'
import { useBestOneRms, useMuscleVolume, useTrainedExercises, useWeeks } from '../db/insights'
import type { Profile, Settings } from '../db/types'
import { exerciseSeries, metricFor } from '../game/charts'
import { dateOfDay } from '../lib/date'
import { fmt, fmtInt, formatDistance, formatPace, formatVolume, formatWeight } from '../lib/format'
import { BarChart, LineChart } from '../ui/Charts'
import { HubLinks } from '../ui/HubLinks'
import { Overview } from '../ui/Overview'
import { Choice, Stepper } from '../ui/controls'
import { BODY_WEIGHT } from '../config/standards'

const WEEKS = 12
const shortDate = (d: Date) => `${d.getDate()}.${d.getMonth() + 1}.`

type Kind = 'volume' | 'workouts' | 'km'

export function ProgressPage({ settings: s, profile }: { settings: Settings; profile: Profile }) {
  const nav = useNavigate()
  const weeks = useWeeks(WEEKS)
  const trained = useTrainedExercises()
  const vol = useMuscleVolume(s.goal)
  const best = useBestOneRms()
  const standards = Object.keys(STANDARDS).filter((id) => (best?.[id] ?? 0) > 0)
  const [kind, setKind] = useState<Kind>('volume')
  const [picked, setPicked] = useState<string | null>(null)
  const exId = picked ?? trained?.[0]?.id ?? null
  const history = useExerciseHistory(exId ?? undefined)

  const hasKm = (weeks ?? []).some((w) => w.km > 0)
  const total = (weeks ?? []).reduce((a, w) => a + (kind === 'volume' ? w.volumeKg : kind === 'km' ? w.km : w.workouts), 0)
  const empty = weeks !== undefined && weeks.every((w) => w.workouts === 0)

  const barData = (weeks ?? []).map((w, i, all) => ({
    label: shortDate(dateOfDay(w.weekStart)),
    value: kind === 'volume' ? w.volumeKg : kind === 'km' ? w.km : w.workouts,
    highlight: i === all.length - 1,
  }))
  const fmtBar = (v: number) => (kind === 'volume' ? formatVolume(v, s.weightUnit) : kind === 'km' ? formatDistance(v, s.distanceUnit) : fmtInt(v))
  const kindLabel = kind === 'volume' ? 'Volumen' : kind === 'km' ? 'Distanz' : 'Einheiten'

  const ex = exId ? getExercise(exId) : null
  const metric = exId ? metricFor(exId) : 'oneRm'
  const series = exId && history ? exerciseSeries(history, metric) : []
  const lineData = series.map((p) => ({ label: shortDate(new Date(p.at)), value: p.value, pr: p.pr }))
  const fmtLine = (v: number) =>
    metric === 'oneRm' ? formatWeight(Math.round(v * 2) / 2, s.weightUnit) : metric === 'distance' ? formatDistance(v, s.distanceUnit) : metric === 'minutes' ? `${fmtInt(v)} min` : `${fmtInt(v)}${ex?.timed ? ' s' : ' Wdh.'}`
  const first = series[0]?.value ?? 0
  const lastV = series[series.length - 1]?.value ?? 0
  const change = first > 0 ? Math.round(((lastV - first) / first) * 100) : 0
  const metricName = metric === 'oneRm' ? 'Geschätztes 1RM' : metric === 'distance' ? 'Längster Lauf' : metric === 'minutes' ? 'Längste Einheit' : ex?.timed ? 'Längste Haltezeit' : 'Beste Wiederholungen'
  const bestPace = history?.length
    ? history.reduce((a, x) => (x.distanceKm && x.durationSec && !x.warmup ? Math.min(a, x.durationSec / x.distanceKm) : a), Infinity)
    : Infinity

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Entwicklung</div>
          <h1>Fortschritt</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück zum Dashboard" onClick={() => nav('/')}>✕</button>
      </header>

      <Overview settings={s} profile={profile} />

      <HubLinks
        label="Fortschritt"
        items={[
          { to: '/meisterschaft', title: 'Karten', sub: 'Jede Übung hat Stufen und einen Rang' },
          { to: '/ziele', title: 'Ziele', sub: 'Gewichte mit Etappen' },
          { to: '/rueckblick', title: 'Rückblicke', sub: 'Woche, Monat, Jahr' },
        ]}
      />

      {empty ? (
        <div className="card">
          <strong>Noch nichts zu sehen</strong>
          <p className="muted" style={{ marginBottom: 0 }}>Nach deinem ersten abgeschlossenen Workout füllen sich hier die Diagramme.</p>
        </div>
      ) : (
        <>
          <section className="card">
            <div className="eyebrow">Letzte {WEEKS} Wochen</div>
            <div style={{ margin: '10px 0' }}>
              <Choice
                label="Anzeige"
                cols={hasKm ? 3 : 2}
                value={kind}
                onChange={setKind}
                options={[
                  { value: 'volume', label: 'Volumen' },
                  { value: 'workouts', label: 'Einheiten' },
                  ...(hasKm ? [{ value: 'km' as const, label: 'Distanz' }] : []),
                ]}
              />
            </div>
            <BarChart
              data={barData}
              color="var(--cyan)"
              format={fmtBar}
              summary={`${kindLabel} pro Woche, ${WEEKS} Wochen, insgesamt ${fmtBar(total)}`}
            />
            <div className="muted" style={{ fontSize: 14 }}>
              Gesamt: {fmtBar(total)} · diese Woche: {fmtBar(barData[barData.length - 1]?.value ?? 0)}
            </div>
          </section>

          <section className="card volume" aria-label="Sätze pro Muskelgruppe">
            <div className="eyebrow">Harte Sätze diese Woche</div>
            <p className="muted" style={{ margin: '6px 0 12px', fontSize: 14 }}>
              Gezählt werden Arbeitssätze, bei denen höchstens 3 Wiederholungen im Tank blieben. Der grüne Bereich ist ein Richtwert für deine Woche.
            </p>
            {(vol?.now ?? []).map((g, i) => {
              const prev = vol?.before[i]?.sets ?? 0
              const max = Math.max(g.band[1] * 1.25, g.sets, 1)
              const note = g.status === 'low' ? 'Noch Luft nach oben' : g.status === 'high' ? 'Viel, achte auf Erholung' : 'Im Bereich'
              return (
                <div key={g.id} className="vol-row" role="group" aria-label={`${g.label}: ${g.sets} Sätze, Bereich ${g.band[0]} bis ${g.band[1]}. ${note}`}>
                  <span className="vol-name">{g.label}</span>
                  <span className="vol-track" aria-hidden="true">
                    <span className="vol-band" style={{ left: `${(g.band[0] / max) * 100}%`, width: `${((g.band[1] - g.band[0]) / max) * 100}%` }} />
                    <span className={`vol-fill ${g.status}`} style={{ width: `${(g.sets / max) * 100}%` }} />
                  </span>
                  <span className="num vol-n">{g.sets}</span>
                  <span className="muted vol-prev">Vorwoche {prev}</span>
                </div>
              )
            })}
          </section>

          {standards.length > 0 && (
            <section className="card standards" aria-label="Kraftstandards">
              <div className="eyebrow">Kraftstandards</div>
              <p className="muted" style={{ margin: '6px 0 8px', fontSize: 14 }}>
                Dein geschätztes 1RM im Verhältnis zum Körpergewicht. Ein Richtwert zur Orientierung, kein Urteil.
              </p>
              <Stepper
                label="Körpergewicht"
                value={s.bodyWeightKg ?? BODY_WEIGHT.default}
                step={0.5}
                min={BODY_WEIGHT.min}
                max={BODY_WEIGHT.max}
                format={(v) => formatWeight(v, s.weightUnit)}
                onChange={(bodyWeightKg) => void updateSettings({ bodyWeightKg })}
              />
              {standards.map((id) => {
                const st = standardFor(id, best![id], s.bodyWeightKg ?? BODY_WEIGHT.default)
                if (!st) return null
                return (
                  <div key={id} className="std-row" role="group" aria-label={`${getExercise(id).name}: ${st.name}, geschätztes 1RM ${formatWeight(Math.round(best![id]), s.weightUnit)}`}>
                    <div className="card-row">
                      <strong>{getExercise(id).name}</strong>
                      <span className="std-level">{st.name}</span>
                    </div>
                    <div className="std-track" aria-hidden="true"><span className="std-fill" style={{ width: `${Math.max(4, st.progress * 100)}%` }} /></div>
                    <span className="muted" style={{ fontSize: 13 }}>
                      1RM ca. {formatWeight(Math.round(best![id]), s.weightUnit)} · {fmt(Math.round(st.ratio * 100) / 100)} × Körpergewicht
                      {st.nextKg != null && ` · ${st.nextName} ab ${formatWeight(Math.ceil(st.nextKg), s.weightUnit)}`}
                    </span>
                  </div>
                )
              })}
            </section>
          )}

          <section className="card">
            <div className="eyebrow">Übung</div>
            {trained && trained.length > 0 ? (
              <>
                <select
                  className="text-input"
                  aria-label="Übung auswählen"
                  value={exId ?? ''}
                  onChange={(e) => setPicked(e.target.value)}
                  style={{ margin: '10px 0' }}
                >
                  {trained.map((t) => (
                    <option key={t.id} value={t.id}>{getExercise(t.id).name}</option>
                  ))}
                </select>
                {series.length === 0 ? (
                  <div className="muted">Für diese Übung gibt es noch keine auswertbaren Sätze.</div>
                ) : (
                  <>
                    <div className="muted" style={{ fontSize: 14, marginBottom: 6 }}>{metricName} pro Einheit</div>
                    <LineChart
                      data={lineData}
                      color="var(--lime)"
                      format={fmtLine}
                      summary={`${metricName} von ${ex?.name}: von ${fmtLine(first)} auf ${fmtLine(lastV)} in ${series.length} Einheiten`}
                    />
                    <div className="stat-line">
                      <div><span className="muted">Einheiten</span><strong>{series.length}</strong></div>
                      <div><span className="muted">Bestwert</span><strong>{fmtLine(Math.max(...series.map((p) => p.value)))}</strong></div>
                      <div><span className="muted">Seit Beginn</span><strong>{series.length > 1 ? `${change > 0 ? '+' : ''}${fmt(change)} %` : 'Erster Wert'}</strong></div>
                      {Number.isFinite(bestPace) && <div><span className="muted">Beste Pace</span><strong>{formatPace(bestPace, s.distanceUnit)}</strong></div>}
                    </div>
                    <div className="muted" style={{ fontSize: 13 }}>Orange Punkte markieren persönliche Rekorde.</div>
                  </>
                )}
              </>
            ) : (
              <div className="muted" style={{ marginTop: 8 }}>Sobald du Sätze geloggt hast, kannst du hier jede Übung einzeln ansehen.</div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
