import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { addPhoto, usePhotos } from '../db/photos'
import { useProgram } from '../db/program'
import type { Pose, Settings } from '../db/types'
import { buzz } from '../lib/haptics'
import { mineSound, warm } from '../lib/mineSound'
import { POSES, POSE_LABEL, fileToPhoto, outlineUrl, toPhoto } from '../lib/photo'
import { Icon } from '../ui/Icon'
import { PhotoImage, useBlobUrl } from '../ui/PhotoImage'

const TIMERS = [0, 3, 10] as const
interface Prefs { timer: number; ghost: number; facing: 'user' | 'environment' }
const KEY = 'kamera'
const DEFAULTS: Prefs = { timer: 10, ghost: 40, facing: 'user' }
const readPrefs = (): Prefs => {
  try { return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>) } } catch { return DEFAULTS }
}

/** Kamera mit dem alten Foto durchsichtig darüber, Selbstauslöser und Regler für die Durchsichtigkeit. */
export function CameraPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const pose = (POSES.find((p) => p === params.get('ansicht')) ?? 'front') as Pose
  const old = usePhotos()?.filter((p) => p.pose === pose)[0]
  const week = useProgram()?.week
  const [prefs, setPrefs] = useState(readPrefs)
  const [error, setError] = useState<string | null>(null)
  const [live, setLive] = useState(false)
  /** Verbleibende Sekunden des Selbstauslösers */
  const [left, setLeft] = useState<number | null>(null)
  const [shot, setShot] = useState<Blob | null>(null)
  const [flash, setFlash] = useState(0)
  const [saving, setSaving] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const shotUrl = useBlobUrl(shot ?? undefined)
  const back = () => nav(`/fotos?ansicht=${pose}`, { replace: true })
  const change = (p: Partial<Prefs>) => {
    const next = { ...prefs, ...p }
    setPrefs(next)
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* gesperrter Speicher: gilt nur bis zum Schließen */ }
  }

  // Kamera an, solange die Seite offen und kein Foto zu prüfen ist
  const reviewing = !!shot
  useEffect(() => {
    if (reviewing) return
    let gone = false
    let stream: MediaStream | undefined
    let lock: WakeLockSentinel | undefined
    const stop = () => {
      stream?.getTracks().forEach((t) => t.stop())
      stream = undefined
      setLive(false)
    }
    const open = async () => {
      if (stream || gone) return
      if (!navigator.mediaDevices?.getUserMedia) return setError('Dein Browser gibt die Kamera hier nicht frei.')
      try {
        const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: prefs.facing, width: { ideal: 2560 }, height: { ideal: 1920 } } })
        if (gone) return got.getTracks().forEach((t) => t.stop())
        stream = got
        setError(null)
        const v = video.current
        if (!v) return
        v.srcObject = got
        await v.play()
        if (!gone) setLive(true)
        lock = await navigator.wakeLock?.request('screen').catch(() => undefined)
        if (gone) void lock?.release()
      } catch (e) {
        if (gone) return
        const name = (e as Error).name
        if (name === 'AbortError') return
        setError(name === 'NotAllowedError' ? 'Die App darf die Kamera noch nicht benutzen. Erlaube sie in den Einstellungen deines Browsers.'
          : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'Hier wurde keine Kamera gefunden.' : 'Die Kamera lässt sich gerade nicht öffnen. Benutzt sie eine andere App?')
      }
    }
    // In den Hintergrund: Kamera aus, beim Zurückkommen wieder an
    const seen = () => (document.hidden ? (setLeft(null), stop()) : void open())
    document.addEventListener('visibilitychange', seen)
    void open()
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', seen)
      stop()
      void lock?.release()
    }
  }, [prefs.facing, reviewing])

  const shoot = async () => {
    const v = video.current
    if (!v?.videoWidth) return
    setFlash((n) => n + 1)
    mineSound(s.sound, 'goal', { volume: 0.7 })
    buzz(s.haptics, [40, 30, 90])
    try { setShot(await toPhoto(v, v.videoWidth, v.videoHeight)) } catch (e) { setError((e as Error).message) }
  }
  const press = () => {
    if (left !== null) return setLeft(null)
    if (!prefs.timer) return void shoot()
    warm(s.sound, ['coin1', 'goal'])
    setLeft(prefs.timer)
  }
  useEffect(() => {
    if (left === null) return
    if (left === 0) {
      setLeft(null)
      return void shoot()
    }
    mineSound(s.sound, 'coin1', { rate: left <= 3 ? 1.4 : 1, volume: 0.6 })
    const t = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left])

  const onFile = async (f: File | undefined) => {
    if (file.current) file.current.value = ''
    if (!f) return
    try { setShot(await fileToPhoto(f)) } catch { setError('Dieses Bild lässt sich nicht öffnen.') }
  }
  const keep = async () => {
    if (!shot || saving) return
    setSaving(true)
    try {
      await addPhoto({ pose, takenAt: Date.now(), ...(week && { week }), image: shot })
      back()
    } catch {
      setSaving(false)
      setError('Das Foto konnte nicht gespeichert werden. Ist der Speicher deines Handys voll?')
    }
  }

  const mirror = prefs.facing === 'user'
  const guide = old
    ? <PhotoImage photo={old} className={`cam-ghost ${mirror ? 'mirror' : ''}`} />
    : <img className={`cam-ghost outline ${pose}`} src={outlineUrl(s.figure, pose)} alt="" />

  return (
    <div className="cam">
      <header className="cam-top">
        <button type="button" className="sec" onClick={back}>Abbrechen</button>
        <strong>{POSE_LABEL[pose]}</strong>
        {shot ? <span className="cam-gap" /> : <button type="button" className="sec icon-sec" aria-label={mirror ? 'Zur Kamera hinten wechseln' : 'Zur Kamera vorne wechseln'} onClick={() => { setLeft(null); change({ facing: mirror ? 'environment' : 'user' }) }}><Icon name="flip" /></button>}
      </header>

      <div className="cam-frame">
        {shot ? shotUrl && <img className="photo" src={shotUrl} alt="Dein neues Foto" /> : (
          <>
            <video ref={video} className={mirror ? 'mirror' : ''} playsInline muted autoPlay />
            {!error && <div className="cam-guide" style={{ opacity: prefs.ghost / 100 }} aria-hidden="true">{guide}</div>}
            {!live && !error && <p className="cam-msg">Kamera startet …</p>}
          </>
        )}
        {error && <p className="cam-msg" role="alert">{error}</p>}
        {left !== null && left > 0 && <div key={left} className="cam-count num" role="timer" aria-live="assertive">{left}</div>}
        {flash > 0 && <div key={`f${flash}`} className="cam-flash" />}
      </div>

      <footer className="cam-bot">
        {shot ? (
          <>
            <p>Gefällt es dir? Es bleibt nur auf diesem Handy.</p>
            <div className="two-btns">
              <button type="button" className="btn-ghost" onClick={() => { setShot(null); setError(null) }}>Nochmal</button>
              <button type="button" className="btn-primary" disabled={saving} onClick={() => void keep()}>Behalten</button>
            </div>
          </>
        ) : (
          <>
            <p>{old ? 'Stell dich so hin wie auf deinem ersten Foto.' : pose === 'side' ? 'Dreh dich so zur Seite wie der Umriss. So passen später alle Fotos zusammen.' : 'Stell dich in den Umriss. So passen später alle Fotos zusammen.'}</p>
            <label className="cam-slide">
              <span>{old ? 'Altes Foto' : 'Umriss'}</span>
              <input type="range" min={0} max={90} step={5} value={prefs.ghost} onChange={(e) => change({ ghost: Number(e.target.value) })} aria-label={old ? 'Wie deutlich das alte Foto zu sehen ist' : 'Wie deutlich der Umriss zu sehen ist'} aria-valuetext={`${prefs.ghost} Prozent`} />
              <b className="num">{prefs.ghost} %</b>
            </label>
            <div className="cam-row">
              <div className="cam-timer" role="group" aria-label="Selbstauslöser">
                <Icon name="timer" size={20} />
                {TIMERS.map((t) => <button key={t} type="button" aria-pressed={prefs.timer === t} aria-label={t ? `Selbstauslöser ${t} Sekunden` : 'Selbstauslöser aus'} onClick={() => { setLeft(null); change({ timer: t }) }}>{t ? `${t} s` : 'Aus'}</button>)}
              </div>
              <button type="button" className={`cam-shot ${left !== null ? 'run' : ''}`} disabled={!live} aria-label={left !== null ? 'Selbstauslöser stoppen' : 'Foto aufnehmen'} onClick={press} />
              <button type="button" className="sec" onClick={() => file.current?.click()}>Galerie</button>
            </div>
            <input ref={file} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Bild aus der Galerie wählen" onChange={(e) => void onFile(e.target.files?.[0])} />
          </>
        )}
      </footer>
    </div>
  )
}
