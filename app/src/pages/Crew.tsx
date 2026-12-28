import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ORE_BY_ID, ORES } from '../config/mine'
import { db } from '../db/db'
import { buyCrew, settleCrew, useStock, type Crew } from '../db/mine'
import type { Settings } from '../db/types'
import { useToday } from '../db/workouts'
import { fedUntil, goldPerDay, hireCost, KUMPEL, nextUpgrade } from '../game/kumpel'
import { formatMoney } from '../game/money'
import { zoneOf } from '../game/mine'
import { buzz } from '../lib/haptics'
import { audio } from '../lib/sound'
import { OreIcon } from '../ui/mine/OreIcon'
import { useSale } from '../ui/mine/useSale'
import { crewCanvas, type CrewScene } from '../ui/crewCanvas'

/** Leise Klänge: Picken beim Treffer, ein Ton beim zerbrochenen Block */
function ping(on: boolean, last: { at: number }, kind: 'hit' | 'break', ore: number) {
  const ac = on ? audio() : null
  const now = performance.now()
  if (!ac || (kind === 'hit' && now - last.at < 110)) return
  last.at = now
  const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime
  o.type = kind === 'hit' ? 'triangle' : 'sine'
  o.frequency.value = kind === 'hit' ? 1500 + ore * 140 + Math.random() * 300 : 520 + ore * 60
  v.gain.setValueAtTime(kind === 'hit' ? 0.025 : 0.04, t)
  v.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'hit' ? 0.07 : 0.16))
  o.connect(v).connect(ac.destination)
  o.start(t)
  o.stop(t + 0.2)
}

export function CrewPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const today = useToday()
  const stock = useStock(today)
  const [crew, setCrew] = useState<Crew | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [message, setMessage] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<CrewScene>({ levels: [], ores: [], counts: [], asleep: true, slot: true })
  const sound = useRef(s.sound)
  const busy = useRef(false)
  const { sell, show } = useSale(s, today)

  // Beim Öffnen und dann jede Minute gutschreiben
  useEffect(() => {
    let alive = true
    const run = (greet: boolean) => void settleCrew(db, Date.now()).then((c) => {
      if (!alive) return
      setCrew(c)
      setNow(Date.now())
      if (greet && c.gained >= 1) setMessage(`Deine Kumpel haben Erz für ${formatMoney(c.gained)} eingelagert.`)
    })
    run(true)
    const timer = setInterval(() => run(false), 60000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])

  const levels = stock?.mine.kumpel?.levels ?? []
  // Im Testmodus sind die Kumpel immer versorgt
  const fed = !stock ? 0 : stock.mine.test ? now + KUMPEL.foodDays * 86400000 : fedUntil(stock.hauls.map((h) => h.at))
  const asleep = fed <= now
  useEffect(() => {
    scene.current = { levels, ores: crew?.ores ?? [], counts: crew?.counts ?? [], asleep, slot: levels.length < KUMPEL.max }
    sound.current = s.sound
  })

  const loaded = !!stock
  useEffect(() => {
    if (!loaded) return
    const still = document.documentElement.classList.contains('reduce-motion')
    const last = { at: 0 }
    const v = crewCanvas(canvas.current!, still, (kind, ore) => ping(sound.current, last, kind, ore))
    let before = performance.now(), frame = 0
    const draw = (t: number) => {
      const dt = Math.min(0.05, Math.max(0, (t - before) / 1000))
      before = t
      v.draw(t, dt, scene.current)
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    const size = () => v.size()
    addEventListener('resize', size)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('resize', size)
    }
  }, [loaded])

  if (!stock) return null
  const money = stock.mine.money
  const base = crew?.base ?? KUMPEL.minBase
  const perDay = goldPerDay(levels, base)
  const hire = crew ? hireCost(levels.length, base) : null
  const up = crew ? nextUpgrade(levels, base) : null
  const days = Math.max(0, (fed - now) / 86400000)

  const buy = async (what: 'hire' | 'upgrade') => {
    if (busy.current) return
    busy.current = true
    // Ton direkt beim Tippen wecken, iPhones erlauben es später nicht mehr
    if (s.sound) audio()
    try {
      if (!(await buyCrew(db, what, Date.now()))) return
      setCrew(await settleCrew(db, Date.now()))
      setNow(Date.now())
      buzz(s.haptics, [30, 40, 60])
      setMessage(what === 'hire' ? 'Ein neuer Kumpel ist da!' : 'Ein Kumpel ist jetzt besser ausgerüstet!')
    } finally {
      busy.current = false
    }
  }

  return (
    <div className="crew">
      <header>
        <div className="crew-head">
          <div><small>Dein Gold</small><b className="num crew-gold">{formatMoney(money)}</b></div>
          <div className="crew-rate"><small>{levels.length} von {KUMPEL.max} Kumpel</small><b className="num">Erz für {formatMoney(perDay, 1)}/Tag</b></div>
          <button className="icon-btn" aria-label="Zurück zur Mine" onClick={() => nav('/mine', { replace: true })}>✕</button>
        </div>
        <div className="crew-food"><span>Proviant</span><span className="num">{days > 0 ? `noch ${days >= 1 ? `${Math.ceil(days)} ${Math.ceil(days) === 1 ? 'Tag' : 'Tage'}` : `${Math.ceil(days * 24)} Std.`}` : 'leer'}</span></div>
        <div className="crew-bar" role="progressbar" aria-label="Proviant" aria-valuemin={0} aria-valuemax={KUMPEL.foodDays} aria-valuenow={Math.round(days * 10) / 10}><i style={{ width: `${Math.min(100, (days / KUMPEL.foodDays) * 100)}%` }} /></div>
      </header>
      <div className="crew-cave" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}mine/bg-${zoneOf(stock.mine.depth)}.webp)` }}>
        <canvas ref={canvas} role="img" aria-label={`${levels.length} Kumpel im Stollen, ${asleep ? 'sie schlafen' : 'sie schürfen'}`} />
      </div>
      <footer>
        {Object.keys(stock.crew).length > 0 && (
          <div className="crew-stash">
            <ul aria-label="Erz von deinen Kumpeln im Lager">
              {ORES.filter((o) => stock.crew[o.id]).map((o) => <li key={o.id} title={ORE_BY_ID[o.id].name}><OreIcon id={o.id} size={30} /><b className="num">{formatMoney(stock.crew[o.id], 1)}</b><span className="sr-only">{o.name}</span></li>)}
            </ul>
            <button type="button" onClick={() => void sell()}>Lager verkaufen<small className="num">+{formatMoney(stock.value, 1)}</small></button>
          </div>
        )}
        {asleep && levels.length > 0
          ? <p role="status">Deine Kumpel schlafen. Trainiere, dann gibt es neuen Proviant.</p>
          : message && <p role="status">{message}</p>}
        <div className="crew-buy">
          <button className="dive-go" disabled={hire == null || money < hire} onClick={() => void buy('hire')}>
            {levels.length >= KUMPEL.max ? 'Stollen voll' : <>Kumpel holen<small>{hire != null ? `${formatMoney(hire, 1)} Gold` : ''}</small></>}
          </button>
          <button className="dive-go up" disabled={!up || money < up.cost} onClick={() => void buy('upgrade')}>
            {levels.length > 0 && !up ? 'Alle voll' : <>Aufleveln<small>{up ? `${formatMoney(up.cost, 1)} Gold` : 'erst Kumpel holen'}</small></>}
          </button>
        </div>
        <details>
          <summary>So funktioniert es</summary>
          <p>Deine Kumpel schürfen nebenher Erz und legen es in dein Lager, auch wenn die App zu ist. Verkaufen musst du es selbst. Jedes Training gibt ihnen Proviant für {KUMPEL.foodDays} Tage, ohne Proviant schlafen sie nur, verloren geht nichts. Aufgelevelt wird immer der schwächste, jede Stufe gräbt ein besseres Erz, bis zum tiefsten deiner Mine. Sie bringen weniger als dein Training und ihr Erz zählt nicht zu „Insgesamt verdient“.</p>
        </details>
      </footer>
      {show}
    </div>
  )
}
