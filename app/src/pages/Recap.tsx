import { AnimatePresence, animate, motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { getExercise } from '../config/exercises'
import { useBody } from '../db/body'
import { db } from '../db/db'
import { usePhotos } from '../db/photos'
import { markRecapSeen } from '../db/recap'
import type { PhotoRecord, Settings } from '../db/types'
import { bodyMap } from '../game/bodyMap'
import { compareLoad } from '../game/compare'
import { recapBody, recapOf, recapPhotos, type Recap, type RecapKind } from '../game/recap'
import { bodyChange } from '../lib/bodyText'
import { dayNumber } from '../lib/date'
import { fmt, fmtInt, fromDisplayWeight, toDisplayWeight } from '../lib/format'
import { buzz } from '../lib/haptics'
import { setWords, valueText } from '../lib/liftText'
import { mineSound, warm } from '../lib/mineSound'
import { BackgroundToggle } from '../ui/BackgroundToggle'
import { BodyPicture } from '../ui/BodyPicture'
import { Toggle } from '../ui/controls'
import { RANK_TONES } from '../ui/crystal'
import { playCrystalShow } from '../ui/crystalShow'
import { Icon } from '../ui/Icon'
import { PhotoCompare, photoLabel } from '../ui/PhotoCompare'
import { PhotoImage } from '../ui/PhotoImage'
import { recapImage } from '../ui/recapImage'
import { useCutouts } from '../ui/useCutouts'
import { useShareImage } from '../ui/useShareImage'

const SPARKS = ['#c6ff3d', '#22d3ee', '#a78bfa', '#ff8a3d', '#ffd84d']
const up = (k: number) => ({ initial: { opacity: 0, y: 22 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.15 + k * 0.14, duration: 0.5, ease: [0.2, 0.8, 0.2, 1] as const } })

/** Große Zahl mit Einheit: Tonnen, bei Pfund in Tausend */
function loadParts(kg: number, s: Settings): { value: string; unit: string } {
  const n = s.weightUnit === 'kg' ? kg / 1000 : kg / fromDisplayWeight(1, 'lb') / 1000
  const value = n >= 100 ? String(Math.round(n)) : fmt(n)
  return { value, unit: s.weightUnit === 'kg' ? (value === '1' ? 'Tonne' : 'Tonnen') : 'Tausend Pfund' }
}

/** Zahl, die hochzählt */
function CountUp({ to, still }: { to: number; still: boolean }) {
  const [n, setN] = useState(still ? to : 0)
  useEffect(() => {
    if (still) return setN(to)
    const run = animate(0, to, { duration: 1.3, delay: 0.25, ease: 'easeOut', onUpdate: (v) => setN(Math.round(v)) })
    return () => run.stop()
  }, [to, still])
  return <>{fmtInt(n)}</>
}

/** Die Tonnen der ersten Woche zerspringen, heraus kommt alles, was du bewegt hast. */
function LoadSlide({ r, settings: s, onError }: { r: Recap; settings: Settings; onError: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const total = loadParts(r.volumeKg, s), first = loadParts(r.firstWeekKg, s)
  const lifted = compareLoad(r.volumeKg)?.text
  useEffect(() => {
    warm(s.sound, [...(s.reduceMotion ? [] : ['riser', 'shatter'] as const), 'record'])
    return playCrystalShow(canvas.current!, {
      from: first.value, to: total.value, fromTone: RANK_TONES[2], tone: RANK_TONES[7], unit: total.unit, sparks: SPARKS, still: s.reduceMotion,
      space: () => text.current!.offsetTop,
      onStart: () => {
        setReady(true)
        if (!s.reduceMotion) mineSound(s.sound, 'riser', { rate: 1.3, volume: 0.45 })
      },
      onHit: () => {
        if (!s.reduceMotion) mineSound(s.sound, 'shatter', { rate: 1.1, volume: 0.6 })
        mineSound(s.sound, 'record', { volume: 0.8 })
        buzz(s.haptics, s.reduceMotion ? 60 : [60, 40, 140])
      },
    }, onError)
    // Läuft genau einmal je Einblendung
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className={`rc-load crystal ${ready ? 'ready' : ''} ${s.reduceMotion ? 'still' : ''}`}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="crystal-space" />
      <div className="crystal-text" ref={text}>
        <h2>hast du bewegt<span className="sr-only">: {total.value} {total.unit}</span></h2>
        {lifted && <p>{lifted}</p>}
        <p className="rc-small">In Woche 1 waren es {first.value} {first.unit}.</p>
      </div>
    </div>
  )
}

function EndSlide({ r, settings: s, pair, cut }: { r: Recap; settings: Settings; pair: { before: PhotoRecord; after: PhotoRecord } | null; cut: boolean }) {
  const nav = useNavigate()
  const [withPhotos, setWithPhotos] = useState(false)
  const full = r.kind === 'full'
  const load = loadParts(r.volumeKg, s)
  const key = JSON.stringify([r, withPhotos, cut, pair?.before.id, pair?.after.id, s.weightUnit, s.figure])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const draw = useCallback(() => recapImage({
    plan: r.name,
    title: full ? `${r.weeks} Wochen` : 'Halbzeit',
    sub: full ? 'durchgezogen' : `${r.weeks} von ${r.of} Wochen geschafft`,
    stats: [
      { value: fmtInt(r.workouts), label: 'Trainings' },
      ...(r.volumeKg > 0 ? [{ value: load.value, label: load.unit }] : []),
      ...(r.records > 0 ? [{ value: fmtInt(r.records), label: r.records === 1 ? 'Rekord' : 'Rekorde' }] : []),
    ],
    gains: r.gains.map((g) => ({ name: getExercise(g.id).name, from: fmt(g.unit === 'kg' ? toDisplayWeight(g.from, s.weightUnit) : g.from), to: valueText(g.unit, g.to, s) })),
    figure: bodyMap(r.exerciseIds), body: s.figure ?? 'm',
    ...(withPhotos && pair && { photos: { ...pair, cut, labels: [photoLabel(pair.before), photoLabel(pair.after)] as [string, string] } }),
  }), [key])
  const { url, failed, canShare, share, save } = useShareImage(draw, full ? 'rueckblick.png' : 'halbzeit.png')
  return (
    <div className="rc-end">
      <motion.h2 {...up(0)}>{full ? 'Das nimmt dir keiner mehr' : `Noch ${r.of - r.weeks} Wochen`}</motion.h2>
      <motion.div className="rc-card" {...up(1)}>
        {url ? <img src={url} alt={`Dein Rückblick als Bild${withPhotos ? ', mit deinen Fotos' : ''}`} /> : <p className="muted">{failed ? 'Das Bild konnte nicht gezeichnet werden.' : 'Dein Bild wird gezeichnet …'}</p>}
      </motion.div>
      {pair && <Toggle label="Mit meinen Fotos" hint="Nur wenn du es möchtest. Sonst zeigt das Bild die Figur." checked={withPhotos} onChange={setWithPhotos} />}
      <div className="rc-share">
        {canShare && <button className="btn-ghost" onClick={share}>Teilen</button>}
        <button className="btn-ghost" disabled={!url} onClick={save}>Speichern</button>
      </div>
      <button className="btn-primary" onClick={() => nav(full ? '/plan' : '/', { replace: true })}>{full ? 'Nächsten Plan aussuchen' : `Weiter mit Woche ${r.weeks + 1}`}</button>
    </div>
  )
}

/** Rückblick zur Halbzeit und am Ende eines Plans: Seite für Seite zum Weitertippen */
export function RecapPage({ settings: s }: { settings: Settings }) {
  const { run = '', art } = useParams()
  const kind: RecapKind = art === 'halbzeit' ? 'half' : 'full'
  const nav = useNavigate()
  const photos = usePhotos(), body = useBody()
  const data = useLiveQuery(async () => recapOf(await db.workouts.toArray(), await db.sets.toArray(), Number(run), kind), [run, kind])
  const [at, setAt] = useState(0)
  const [noShow, setNoShow] = useState(false)
  const found = useMemo(() => (data && photos ? recapPhotos(photos, data.from, data.to) : null), [data, photos])
  const pair = found?.after ? { before: found.before, after: found.after } : null
  const { busy, failed } = useCutouts(pair ? [pair.before, pair.after] : [], !!s.bodyOnly)
  const has = !!data
  useEffect(() => { if (has) void markRecapSeen({ run: Number(run), kind }) }, [has, run, kind])

  if (data === null) return <Navigate to="/" replace />
  if (!data || !photos || !body) return null
  const r = data, full = kind === 'full'
  const cut = !!s.bodyOnly && !!pair?.before.mask && !!pair.after.mask
  const change = recapBody(body, dayNumber(r.from), dayNumber(r.to))
  const changes = [
    ...(change.weightKg != null ? [{ name: 'Gewicht', text: bodyChange('weight', change.weightKg, s) }] : []),
    ...(change.waistCm != null ? [{ name: 'Bauch', text: bodyChange('waist', change.waistCm, s) }] : []),
  ]
  const hours = Math.round(r.minutes / 60)
  const load = loadParts(r.volumeKg, s)
  const changeRow = changes.length > 0 && <motion.div className="between rc-change" {...up(3)}>{changes.map((x) => <span key={x.name}><small>{x.name}</small><b className="num">{x.text}</b></span>)}</motion.div>

  const slides: Array<{ id: string; dark?: boolean; view: ReactNode }> = [
    { id: 'start', view: (
      <div className="rc-start">
        <motion.div className="rc-figure" initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.1 }}><BodyPicture map={bodyMap(r.exerciseIds)} figure={s.figure} /></motion.div>
        <div className="rc-low">
          <motion.p {...up(1)}>{full ? r.name : `${r.weeks} von ${r.of} Wochen`}</motion.p>
          <motion.h1 {...up(2)}>{full ? `${r.weeks} Wochen durchgezogen` : 'Halbzeit!'}</motion.h1>
          <motion.div className="rc-stats" {...up(4)}>
            <span><b className="num"><CountUp to={r.workouts} still={s.reduceMotion} /></b>Trainings</span>
            <span><b className="num"><CountUp to={r.sets} still={s.reduceMotion} /></b>Sätze</span>
            {hours > 0 && <span><b className="num"><CountUp to={hours} still={s.reduceMotion} /></b>{hours === 1 ? 'Stunde' : 'Stunden'}</span>}
          </motion.div>
        </div>
      </div>
    ) },
    ...(r.volumeKg > 0 ? [{ id: 'last', dark: true, view: noShow ? (
      <div className="rc-mid"><p>Du hast</p><strong className="rc-huge num">{load.value}</strong><h2>{load.unit} bewegt</h2><p>{compareLoad(r.volumeKg)?.text}</p></div>
    ) : <LoadSlide r={r} settings={s} onError={() => setNoShow(true)} /> }] : []),
    ...(r.gains.length ? [{ id: 'mehr', view: (
      <div className="rc-gains">
        <motion.h2 {...up(0)}>{r.gains.length > 1 ? 'Hier bist du am stärksten gewachsen' : 'Hier bist du gewachsen'}</motion.h2>
        {r.gains.map((g, k) => (
          <motion.section key={g.id} {...up(k * 2 + 1)}>
            <h3 lang="de">{getExercise(g.id).name}</h3>
            <div className="rc-gain num"><span>{valueText(g.unit, g.from, s)}</span><Icon name="next" size={20} /><b>{valueText(g.unit, g.to, s)}</b></div>
            <div className="rc-bar" aria-hidden="true">
              <i style={{ width: `${(g.from / g.to) * 100}%` }} />
              <motion.b initial={{ width: 0 }} animate={{ width: `${(1 - g.from / g.to) * 100}%` }} transition={{ delay: s.reduceMotion ? 0 : 0.6 + k * 0.3, duration: s.reduceMotion ? 0 : 0.9, ease: 'easeOut' }} />
            </div>
          </motion.section>
        ))}
      </div>
    ) }] : []),
    ...(full && r.records > 0 ? [{ id: 'rekorde', view: (
      <div className="rc-mid gold">
        <motion.strong className="rc-huge num" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 16, delay: 0.1 }}><CountUp to={r.records} still={s.reduceMotion} /></motion.strong>
        <motion.h2 {...up(2)}>Mal warst du besser als je zuvor</motion.h2>
        <motion.p {...up(3)}>Neue Rekorde bei {r.recordLifts} {r.recordLifts === 1 ? 'Übung' : 'Übungen'}.</motion.p>
        {r.heaviest && <motion.div className="rc-best" {...up(5)}><small>Dein schwerster Satz</small><b className="num">{setWords(r.heaviest, s)}</b><span lang="de">{getExercise(r.heaviest.exerciseId).name}</span></motion.div>}
      </div>
    ) }] : []),
    ...(pair ? [{ id: 'fotos', view: (
      <div className="rc-photos">
        <motion.h2 {...up(0)}>{full ? 'Und so sieht das aus' : 'Schau mal genau hin'}</motion.h2>
        <motion.div className="cmp-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
          <PhotoCompare left={pair.before} right={pair.after} cut={cut} play={!s.reduceMotion} />
          <BackgroundToggle on={!!s.bodyOnly} busy={busy} />
        </motion.div>
        {failed && <p className="muted" role="status">Das Ausschneiden hat nicht geklappt. Beim ersten Mal brauchst du dafür Internet.</p>}
        {changeRow}
      </div>
    ) }] : full && found ? [{ id: 'fotos', view: (
      <div className="rc-photos">
        <motion.h2 {...up(0)}>So hast du angefangen</motion.h2>
        <motion.div className="cmp single" {...up(1)}><PhotoImage photo={found.before} cut={!!s.bodyOnly && !!found.before.mask} alt={photoLabel(found.before)} /><span className="cmp-tag left">{photoLabel(found.before)}</span></motion.div>
        <motion.div {...up(2)}><button className="btn-ghost" onClick={() => nav(`/fotos/kamera?ansicht=${found.before.pose}`)}>Nachher-Foto machen</button></motion.div>
        {changeRow}
      </div>
    ) }] : changes.length ? [{ id: 'koerper', view: (
      <div className="rc-mid"><motion.h2 {...up(0)}>Und dein Körper</motion.h2>{changes.map((x, k) => <motion.div key={x.name} className="rc-best" {...up(k * 2 + 1)}><small>{x.name}</small><b className="num">{x.text}</b></motion.div>)}</div>
    ) }] : []),
    { id: 'bild', view: <EndSlide r={r} settings={s} pair={pair} cut={cut} /> },
  ]
  const k = Math.min(at, slides.length - 1), slide = slides[k], last = k === slides.length - 1
  const go = (d: 1 | -1) => setAt(Math.max(0, Math.min(slides.length - 1, k + d)))

  return (
    <div
      className={`rc ${slide.dark ? 'dark' : ''}`} role="region" aria-label={full ? 'Dein Rückblick' : 'Dein Halbzeit-Rückblick'}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1) }}
    >
      <header className="rc-top">
        <div className="rc-steps" role="img" aria-label={`Seite ${k + 1} von ${slides.length}`}>{slides.map((x, i) => <i key={x.id} className={i <= k ? 'on' : ''} />)}</div>
        <div className="rc-nav">
          {k > 0 ? <button type="button" className="icon-plain" aria-label="Seite zurück" onClick={() => go(-1)}><Icon name="back" /></button> : <span className="icon-plain" aria-hidden="true" />}
          <button type="button" className="rc-close" onClick={() => nav(-1)}>Schließen</button>
        </div>
      </header>
      <AnimatePresence mode="wait" initial={false}>
        <motion.main key={slide.id} className="rc-slide" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>{slide.view}</motion.main>
      </AnimatePresence>
      {!last && <footer className="rc-foot"><button className="btn-primary" onClick={() => go(1)}>Weiter</button></footer>}
    </div>
  )
}
