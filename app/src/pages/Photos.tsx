import { useRef, useState, type CSSProperties } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useBody } from '../db/body'
import { deletePhoto, usePhotos } from '../db/photos'
import type { PhotoRecord, Pose, Settings } from '../db/types'
import { bodyPoints, valueNear, type BodyKind } from '../game/body'
import { bodyChange } from '../lib/bodyText'
import { dayNumber } from '../lib/date'
import { POSES, POSE_LABEL, nextPose, outlineUrl, savePhoto } from '../lib/photo'
import { BackgroundToggle } from '../ui/BackgroundToggle'
import { Icon } from '../ui/Icon'
import { PhotoImage } from '../ui/PhotoImage'
import { Sheet } from '../ui/Sheet'
import { useCutouts } from '../ui/useCutouts'

const dayText = (p: PhotoRecord) => new Date(p.takenAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })
const label = (p: PhotoRecord) => (p.week ? `Woche ${p.week}` : dayText(p))

/** Vorschlag nach einem neuen Foto */
const MORE: Record<Pose, string> = {
  front: 'Wenn du magst: auch von vorne',
  side: 'Wenn du magst: auch von der Seite',
  back: 'Wenn du magst: auch von hinten',
  legs: 'Wenn du magst: auch die Beine',
}

/** Zwei Fotos übereinander. Der Regler zieht das linke über das rechte. */
function Compare({ left, right, cut }: { left: PhotoRecord; right: PhotoRecord; cut: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const [x, setX] = useState(50)
  const move = (clientX: number) => {
    const r = box.current!.getBoundingClientRect()
    setX(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)))
  }
  return (
    <div
      ref={box}
      className="cmp"
      style={{ '--x': `${x}%` } as CSSProperties}
      role="slider"
      tabIndex={0}
      aria-label={`Vergleich: links ${label(left)}, rechts ${label(right)}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(x)}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e.clientX) }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e.clientX) }}
      onKeyDown={(e) => {
        const d = e.key === 'ArrowLeft' ? -5 : e.key === 'ArrowRight' ? 5 : 0
        if (d) { e.preventDefault(); setX((v) => Math.min(100, Math.max(0, v + d))) }
      }}
    >
      <div className="cmp-clip right"><PhotoImage photo={right} cut={cut} alt={`${label(right)}, ${dayText(right)}`} /></div>
      <div className="cmp-clip"><PhotoImage photo={left} cut={cut} alt={`${label(left)}, ${dayText(left)}`} /></div>
      <span className="cmp-grip" aria-hidden="true" />
      <span className="cmp-tag left">{label(left)}{left.week && <small>{dayText(left)}</small>}</span>
      <span className="cmp-tag right">{label(right)}{right.week && <small>{dayText(right)}</small>}</span>
    </div>
  )
}

export function PhotosPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const pose = (POSES.find((p) => p === params.get('ansicht')) ?? 'front') as Pose
  const all = usePhotos()
  const body = useBody() ?? []
  const [pick, setPick] = useState<{ left?: number; right?: number }>({})
  const [open, setOpen] = useState<PhotoRecord | null>(null)
  const [sure, setSure] = useState(false)
  const list = (all ?? []).filter((p) => p.pose === pose)
  const left = list.find((p) => p.id === pick.left) ?? list[0]
  const right = list.find((p) => p.id === pick.right) ?? list[list.length - 1]
  const shown = left && right ? (left === right ? [left] : [left, right]) : []
  const { busy, failed, retry } = useCutouts(shown, !!s.bodyOnly)
  /** Erst umschalten, wenn beide Seiten fertig sind */
  const cut = !!s.bodyOnly && shown.every((p) => p.mask)
  if (!all) return null
  const close = () => { setOpen(null); setSure(false) }
  const camera = () => nav(`/fotos/kamera?ansicht=${pose}`)
  const more = nextPose(all)
  /** Veränderung zwischen den beiden gezeigten Fotos, wenn um beide Tage herum gemessen wurde */
  const between = (kind: BodyKind) => {
    if (shown.length < 2) return null
    const p = bodyPoints(body, kind), a = valueNear(p, dayNumber(left.takenAt)), b = valueNear(p, dayNumber(right.takenAt))
    return a == null || b == null ? null : bodyChange(kind, b - a, s)
  }
  const changes = [{ name: 'Gewicht', text: between('weight') }, { name: 'Bauch', text: between('waist') }].filter((x) => x.text)

  return (
    <div className="app">
      <header className="tr-top">
        <button type="button" className="icon-plain" aria-label="Zurück" onClick={() => nav('/fortschritt')}><Icon name="back" /></button>
        <h2>Vorher und nachher</h2>
        <span className="icon-plain" aria-hidden="true" />
      </header>
      <div className="seg" role="group" aria-label="Ansicht">
        {POSES.map((p) => <button key={p} type="button" aria-pressed={p === pose} onClick={() => { setPick({}); setParams({ ansicht: p }, { replace: true }) }}>{POSE_LABEL[p]}</button>)}
      </div>

      <div className="cmp-wrap">
      {list.length > 1 && left && right ? <Compare key={pose} left={left} right={right} cut={cut} />
        : list.length === 1 ? (
          <div className="cmp single"><PhotoImage photo={list[0]} cut={cut} alt={`${label(list[0])}, ${dayText(list[0])}`} /><span className="cmp-tag left">{label(list[0])}{list[0].week && <small>{dayText(list[0])}</small>}</span></div>
        ) : (
          <button type="button" className="cmp empty" onClick={camera}>
            <img src={outlineUrl(s.figure, pose)} alt="" />
            <span><strong>{pose === 'side' ? 'Oberkörper von der Seite' : 'Dein erstes Foto'}</strong><small>{pose === 'side' ? 'Hier sieht man Haltung, Bauch und Brust am besten.' : 'Gleicher Ort, gleiches Licht, enge Kleidung. Dann sieht man später am meisten.'}</small></span>
          </button>
        )}
      {list.length > 0 && <BackgroundToggle on={!!s.bodyOnly} busy={busy} />}
      </div>
      {changes.length > 0 && (
        <button type="button" className="between" onClick={() => nav('/koerper')} aria-label={`Zwischen beiden Fotos: ${changes.map((x) => `${x.name} ${x.text}`).join(', ')}. Verlauf ansehen`}>
          {changes.map((x) => <span key={x.name}><small>{x.name}</small><b className="num">{x.text}</b></span>)}<Icon name="next" size={20} />
        </button>
      )}
      <div role="status">
        {busy && <p className="muted" style={{ margin: 0 }}>Der Körper wird ausgeschnitten. Beim ersten Mal lädt die App dafür einmalig etwa 20 MB.</p>}
        {failed && <p className="muted" style={{ margin: 0 }}>Das Ausschneiden hat nicht geklappt. Beim ersten Mal brauchst du dafür Internet.</p>}
        {!!s.bodyOnly && !busy && !failed && shown.some((p) => p.mask === null) && <p className="muted" style={{ margin: 0 }}>{shown.length > 1 ? 'Auf einem der Fotos' : 'Auf dem Foto'} war kein Körper zu erkennen. Du siehst deshalb das Original.</p>}
      </div>
      {failed && <button type="button" className="btn-ghost" onClick={retry}>Nochmal versuchen</button>}
      {list.length === 1 && <p className="muted" style={{ margin: 0 }}>In ein paar Wochen machst du das nächste. Dann liegt dieses hier durchsichtig über der Kamera, und du stellst dich genauso hin.</p>}

      <div className="thumbs">
        <button type="button" className="thumb add" onClick={camera}><i><Icon name="plus" size={32} /></i>Neues Foto</button>
        {list.map((p) => (
          <button type="button" key={p.id} className={`thumb ${list.length > 1 && (p === left || p === right) ? 'on' : ''}`} onClick={() => setOpen(p)} aria-label={`Foto ${label(p)}, ${dayText(p)}`}>
            <i><PhotoImage photo={p} /></i>{label(p)}
          </button>
        ))}
      </div>
      {more && more !== pose && (
        <button type="button" className="btn-ghost" onClick={() => nav(`/fotos/kamera?ansicht=${more}`)}>{MORE[more]}</button>
      )}
      <p className="muted" style={{ margin: 0 }}>Alle Ansichten sind freiwillig. Mach nur die Fotos, die du möchtest.</p>
      <p className="muted" style={{ margin: 0 }}>Deine Fotos bleiben nur auf diesem Handy. Löschst du die App oder ihre Daten, sind sie weg. Sichere sie deshalb ab und zu.</p>

      <Sheet open={!!open} title={open ? `${label(open)}, ${dayText(open)}` : ''} onClose={close}>
        {open && (sure ? (
          <>
            <p className="muted" style={{ margin: 0 }}>Das Foto ist dann weg und lässt sich nicht zurückholen.</p>
            <button className="btn-primary" onClick={() => { void deletePhoto(open.id!); setPick({}); close() }}>Ja, Foto löschen</button>
            <button className="btn-ghost" onClick={() => setSure(false)}>Behalten</button>
          </>
        ) : (
          <>
            {list.length > 1 && (
              <div className="two-btns">
                <button className="btn-ghost" onClick={() => { setPick({ ...pick, left: open.id }); close() }}>Links zeigen</button>
                <button className="btn-ghost" onClick={() => { setPick({ ...pick, right: open.id }); close() }}>Rechts zeigen</button>
              </div>
            )}
            <button className="btn-ghost" onClick={() => void savePhoto(open.image, `foto-${POSE_LABEL[open.pose].toLowerCase()}-${new Date(open.takenAt).toISOString().slice(0, 10)}.jpg`)}>Als Bild speichern</button>
            <button className="btn-ghost" onClick={() => setSure(true)}>Löschen</button>
            <button className="btn-primary" onClick={close}>Fertig</button>
          </>
        ))}
      </Sheet>
    </div>
  )
}
