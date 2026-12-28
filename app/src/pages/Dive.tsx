import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { db } from '../db/db'
import { payDive, placeDive, useStock } from '../db/mine'
import type { Settings } from '../db/types'
import { chanceFor, crashPoint, DIVE, multAt } from '../game/dive'
import { formatMoney } from '../game/money'
import { useToday } from '../db/workouts'
import { diveSound } from '../lib/diveSound'
import { audio } from '../lib/sound'
import { buzz } from '../lib/haptics'
import { diveCanvas, tierColor, type DiveState } from '../ui/diveCanvas'

const times = (m: number) => `×${m.toFixed(2).replace('.', ',')}`

interface Run { bet: number; limit: number; t: number; mult: number; state: DiveState }

export function DivePage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const today = useToday()
  const stock = useStock(today)
  const money = stock?.mine.money ?? 0
  const [percent, setPercent] = useState(10)
  const [state, setState] = useState<DiveState>('idle')
  const [ready, setReady] = useState(false)
  const [message, setMessage] = useState('Setz dein Gold. Der Faktor steigt, bis der Stollen einstürzt.')

  const canvas = useRef<HTMLCanvasElement>(null)
  const multEl = useRef<HTMLElement>(null)
  const gainEl = useRef<HTMLSpanElement>(null)
  const depthEl = useRef<HTMLElement>(null)
  const run = useRef<Run>({ bet: 0, limit: 1, t: 0, mult: 1, state: 'idle' })
  const view = useRef<ReturnType<typeof diveCanvas> | null>(null)
  const sound = useRef<ReturnType<typeof diveSound>>(null)
  const busy = useRef(false)

  const stake = percent >= 100 ? money : Math.floor((money * percent) / 100)

  const finish = (won: boolean) => {
    const r = run.current
    if (r.state !== 'run') return
    r.state = won ? 'won' : 'crash'
    setState(r.state)
    view.current!.finish(won, performance.now())
    if (won) {
      const amount = Math.floor(r.bet * r.mult)
      void payDive(db, amount, today)
      sound.current?.win()
      buzz(s.haptics, [40, 30, 40, 30, 120])
      setMessage(`Geschafft! ${formatMoney(amount)} zurück bei ${times(r.mult)}. Der Stollen hätte bis ${times(r.limit)} gehalten.`)
    } else {
      sound.current?.crash()
      buzz(s.haptics, [80, 40, 160])
      setMessage(r.limit <= 1 ? `Sofort eingestürzt. ${formatMoney(r.bet)} verloren.` : `Eingestürzt bei ${times(r.limit)}. ${formatMoney(r.bet)} verloren.`)
    }
  }
  // Die Zeichenschleife braucht immer die neueste Fassung
  const finishRef = useRef(finish)
  useEffect(() => { finishRef.current = finish })

  const loaded = !!stock
  useEffect(() => {
    if (!loaded) return
    const still = document.documentElement.classList.contains('reduce-motion')
    const v = diveCanvas(canvas.current!, still)
    view.current = v
    let last = performance.now(), frame = 0
    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const r = run.current
      if (r.state === 'run') {
        r.t += dt
        r.mult = Math.floor(multAt(r.t) * 100) / 100
        if (r.t > DIVE.windup) {
          if (r.mult >= r.limit) {
            r.mult = r.limit
            finishRef.current(r.limit >= DIVE.max)
          } else {
            setReady(true)
            sound.current?.tune(r.mult, now)
          }
        }
      }
      v.draw(now, dt, r.state, r.mult)
      multEl.current!.textContent = times(r.mult)
      multEl.current!.style.color = r.state === 'crash' ? '#ff5266' : r.state === 'won' ? '#5effa8' : tierColor(r.mult)
      gainEl.current!.textContent = r.state === 'idle' ? '' : r.state === 'crash' ? 'Einsatz verloren' : `${formatMoney(Math.floor(r.bet * r.mult))}`
      depthEl.current!.textContent = `${Math.round(v.depth).toLocaleString('de-DE')} m`
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    const size = () => v.size()
    addEventListener('resize', size)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('resize', size)
      sound.current?.stop()
    }
  }, [loaded])

  const start = async () => {
    if (busy.current || run.current.state === 'run' || stake <= 0) return
    busy.current = true
    // Ton noch direkt beim Tippen wecken, iPhones erlauben es später nicht mehr
    if (s.sound) audio()
    try {
      const bet = await placeDive(db, stake, today)
      if (!bet) return
      sound.current = diveSound(s.sound)
      run.current = { bet, limit: crashPoint(Math.random()), t: 0, mult: 1, state: 'run' }
      view.current!.start()
      setReady(false)
      setState('run')
      setMessage(`${formatMoney(bet)} im Schacht. Zieh hoch, bevor er einstürzt!`)
    } finally {
      busy.current = false
    }
  }

  if (!stock) return null
  const running = state === 'run'

  return (
    <div className="dive">
      <canvas ref={canvas} aria-hidden="true" />
      <div className="dive-top">
        <div className="dive-chip">Dein Gold<b className="num">{formatMoney(money)}</b></div>
        <div className="dive-chip">Tiefe<b className="num" ref={depthEl}>0 m</b></div>
        <button className="icon-btn" aria-label="Zurück zur Mine" disabled={running} onClick={() => nav('/mine', { replace: true })}>✕</button>
      </div>
      <div className="dive-mult" aria-hidden="true"><b className="num" ref={multEl}>×1,00</b><span className="num" ref={gainEl} /></div>
      <div className="dive-bottom">
        <p role="status">{message}</p>
        {!running && (
          <div className="dive-bet">
            <div className="card-row"><span>Einsatz</span><b className="num">{formatMoney(stake)}</b></div>
            <input type="range" min={1} max={100} value={percent} aria-label="Einsatz in Prozent deines Golds" onChange={(e) => setPercent(Number(e.target.value))} />
            <div className="dive-quick" role="group" aria-label="Schnellwahl">
              {[10, 25, 50, 100].map((p) => <button key={p} type="button" className={percent === p ? 'on' : ''} aria-pressed={percent === p} onClick={() => setPercent(p)}>{p === 100 ? 'Alles' : `${p} %`}</button>)}
            </div>
          </div>
        )}
        {running
          ? <button className="dive-go pull" disabled={!ready} onClick={() => finish(true)}>Hochziehen</button>
          : <button className="dive-go" disabled={stake <= 0} onClick={() => void start()}>{stake > 0 ? 'Bohrer starten' : 'Kein Gold zum Setzen'}</button>}
        <details>
          <summary>Chancen</summary>
          <p>{Math.round(DIVE.instant * 100)} von 100 Fahrten stürzen sofort ein. Sonst erreichst du {[1.5, 2, 5, 10].map((m) => `${times(m)} in ${Math.round(chanceFor(m) * 100)} %`).join(', ')}. Höchstens {times(DIVE.max)}. Auf lange Sicht gewinnt der Stollen. Nur Spielgold, kein echtes Geld. Verlässt du eine laufende Fahrt, ist der Einsatz weg.</p>
        </details>
      </div>
    </div>
  )
}
