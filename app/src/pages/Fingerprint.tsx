import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePrints, type PrintEntry } from '../db/prints'
import type { Settings } from '../db/types'
import { fmtInt } from '../lib/format'
import { Choice } from '../ui/controls'
import { GROUP_COLOR, PrintGlyph, PrintImage } from '../ui/PrintGlyph'

const dateText = (t: number) => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })

const MARGIN = 60
const WIDTH = 1080
/** Wenige Einheiten werden groß gezeichnet, viele dicht gepackt. */
const colsFor = (n: number) => (n <= 12 ? 4 : n <= 40 ? 6 : n <= 110 ? 9 : 12)

/** Jahresposter als SVG: jede Einheit ein Fingerabdruck, chronologisch. */
function Poster({ entries, year, svgRef }: { entries: PrintEntry[]; year: number; svgRef: React.RefObject<SVGSVGElement | null> }) {
  const COLS = colsFor(entries.length)
  const CELL = (WIDTH - MARGIN * 2) / COLS
  const rows = Math.max(1, Math.ceil(entries.length / COLS))
  const width = WIDTH
  const head = 210
  const height = head + rows * CELL + 110
  const tonnes = entries.reduce((a, e) => a + e.volumeKg, 0) / 1000
  const records = entries.reduce((a, e) => a + e.records, 0)
  const groups = Object.keys(GROUP_COLOR)
  return (
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Trainingsjahr ${year}: ${entries.length} Einheiten`} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 16 }}>
      <rect width={width} height={height} fill="#0B0D1A" />
      <text x={MARGIN} y={104} fill="#F2F4FF" fontSize="56" fontWeight="700" fontFamily="Space Grotesk, Arial, sans-serif">Mein Trainingsjahr {year}</text>
      <text x={MARGIN} y={158} fill="#9AA3C7" fontSize="26" fontFamily="Inter, Arial, sans-serif">
        {entries.length} Einheiten · {tonnes.toLocaleString('de-DE', { maximumFractionDigits: 1 })} Tonnen · {records} Rekord-Sätze
      </text>
      {entries.map((e, i) => (
        <PrintGlyph key={e.workout.id} print={e.print} size={CELL * 0.94} x={MARGIN + (i % COLS) * CELL + CELL / 2} y={head + Math.floor(i / COLS) * CELL + CELL / 2} />
      ))}
      {groups.slice(0, 6).map((g, i) => (
        <g key={g}>
          <circle cx={MARGIN + 10 + i * 150} cy={height - 52} r={9} fill={GROUP_COLOR[g]} />
          <text x={MARGIN + 28 + i * 150} y={height - 43} fill="#9AA3C7" fontSize="22" fontFamily="Inter, Arial, sans-serif">{g}</text>
        </g>
      ))}
    </svg>
  )
}

async function savePoster(svg: SVGSVGElement, name: string): Promise<'shared' | 'saved' | 'failed'> {
  try {
    const vb = svg.viewBox.baseVal
    const xml = new XMLSerializer().serializeToString(svg)
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }))
    const img = new Image()
    await new Promise<void>((ok, bad) => {
      img.onload = () => ok()
      img.onerror = () => bad(new Error('img'))
      img.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = vb.width
    canvas.height = vb.height
    canvas.getContext('2d')!.drawImage(img, 0, 0, vb.width, vb.height)
    URL.revokeObjectURL(url)
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
    if (!blob) return 'failed'
    const file = new File([blob], name, { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: name })
      return 'shared'
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    return 'saved'
  } catch {
    return 'failed'
  }
}

export function FingerprintPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const prints = usePrints()
  const [view, setView] = useState<'last' | 'year'>('last')
  const [pickedId, setPickedId] = useState<number | null>(null)
  const [yearPick, setYearPick] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const svgRef = useRef<SVGSVGElement | null>(null)

  const list = useMemo(() => prints ?? [], [prints])
  const years = useMemo(() => [...new Set(list.map((e) => new Date(e.workout.startedAt).getFullYear()))].sort((a, b) => b - a), [list])
  const year = yearPick ?? years[0] ?? new Date().getFullYear()
  const inYear = list.filter((e) => new Date(e.workout.startedAt).getFullYear() === year)
  const current = list.find((e) => e.workout.id === pickedId) ?? list[list.length - 1]
  const recent = [...list].reverse().slice(0, 24)

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Dein Training als Bild</div>
          <h1>Fingerabdruck</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>

      {list.length === 0 ? (
        <div className="card muted">Nach deinem ersten abgeschlossenen Workout entsteht hier dein erster Fingerabdruck.</div>
      ) : (
        <>
          <Choice
            label="Ansicht"
            cols={2}
            value={view}
            onChange={setView}
            options={[{ value: 'last', label: 'Einheiten' }, { value: 'year', label: 'Jahresposter' }]}
          />

          {view === 'last' && current && (
            <>
              <section className="card print-big" aria-label="Ausgewählte Einheit">
                <div className="eyebrow">{current.workout.session} · {dateText(current.workout.startedAt)}</div>
                <div className="print-stage">
                  <PrintImage key={current.workout.id} print={current.print} size={300} animate={!s.reduceMotion} label={`Fingerabdruck von ${current.workout.session}, ${dateText(current.workout.startedAt)}`} />
                </div>
                <div className="muted" style={{ textAlign: 'center', fontSize: 14 }}>
                  {current.print.rings} {current.print.rings === 1 ? 'Übung' : 'Übungen'} · {current.print.segments.length} {current.print.segments.length === 1 ? 'Satz' : 'Sätze'}
                  {current.records > 0 && ` · ${current.records} Rekord${current.records === 1 ? '' : 'e'} (weiße Punkte)`}
                </div>
              </section>

              <section className="card" aria-label="So liest du das Bild">
                <div className="eyebrow">So liest du das Bild</div>
                <p className="muted" style={{ margin: '6px 0 10px', fontSize: 14 }}>
                  Jeder Ring ist eine Übung, von innen nach außen in der Reihenfolge, in der du sie trainiert hast. Jeder Bogen ist ein Satz:
                  je länger, desto mehr Wiederholungen. Je dicker, desto näher an deiner Bestleistung. Je heller, desto weniger war noch im Tank.
                </p>
                <div className="legend">
                  {Object.entries(GROUP_COLOR).map(([g, c]) => (
                    <span key={g} className="legend-item"><i style={{ background: c }} aria-hidden="true" />{g}</span>
                  ))}
                </div>
              </section>

              <section className="section">
                <h2>Letzte Einheiten</h2>
                <div className="print-grid">
                  {recent.map((e) => (
                    <button
                      key={e.workout.id}
                      type="button"
                      className={`print-tile ${e.workout.id === current.workout.id ? 'on' : ''}`}
                      aria-label={`${e.workout.session}, ${dateText(e.workout.startedAt)}`}
                      aria-pressed={e.workout.id === current.workout.id}
                      onClick={() => setPickedId(e.workout.id!)}
                    >
                      <PrintImage print={e.print} size={72} label="" />
                      <span className="muted">{dateText(e.workout.startedAt)}</span>
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}

          {view === 'year' && (
            <>
              {years.length > 1 && (
                <label className="field">
                  <span className="eyebrow">Jahr</span>
                  <select className="text-input" aria-label="Jahr" value={year} onChange={(e) => setYearPick(Number(e.target.value))}>
                    {years.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </label>
              )}
              <section className="card" style={{ padding: 10 }}>
                <Poster entries={inYear} year={year} svgRef={svgRef} />
              </section>
              <button
                className="btn-primary"
                onClick={() => {
                  if (!svgRef.current) return
                  void savePoster(svgRef.current, `trainingsjahr-${year}.png`).then((r) =>
                    setNote(r === 'failed' ? 'Das Speichern hat nicht geklappt.' : r === 'shared' ? 'Bild geteilt.' : 'Bild gespeichert, schau in deine Downloads.'),
                  )
                }}
              >
                Als Bild speichern
              </button>
              <div className="muted" role="status" style={{ textAlign: 'center' }}>
                {note || `${fmtInt(inYear.length)} Einheiten im Bild. Das Bild entsteht nur auf deinem Gerät.`}
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}

