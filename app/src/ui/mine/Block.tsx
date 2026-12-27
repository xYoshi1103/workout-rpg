import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { BLOCK, ORES } from '../../config/mine'
import { blockStage, isWarden } from '../../game/mine'
import { formatMoney } from '../../game/money'
import { CoinIcon } from './Icons'
import { OreIcon, oreImage } from './OreIcon'
import { mineSound, warm } from '../../lib/mineSound'
import { strikeSteps } from '../../game/celebrate'

const url = (name: string) => `${import.meta.env.BASE_URL}block/${name}.webp`
/** Bildsatz und Leuchtfarben: je Erz ein eigener, dazu der Wächter */
const look = (tier: number, warden: boolean) => warden
  ? { key: 'w', glow: '#ff2f6e', chip: '#8b5cf6' }
  : { key: `o${tier}`, glow: ORES[tier].colors[3], chip: ORES[tier].colors[0] }
/** Bild des aktuellen Riesenblocks */
export const blockImage = (tier: number, hits: number, broken: number) => stageImg(look(tier, isWarden(broken)).key, blockStage(hits))
const stageImg = (key: string, stage: number) => url(`${key}-${stage}`)
const shardImg = (key: string, v: number) => url(`${key}-s${v}`)
const pickImg = (material: number) => `${import.meta.env.BASE_URL}werkzeuge/pick-${material}.webp`
/** Hier trifft die Hacke den Block (Anteil der Bühne) */
const HIT = { x: 0.62, y: 0.38 }

interface Part { x: number; y: number; vx: number; vy: number; life: number; max: number; s: number; r: number; vr: number; img?: HTMLImageElement; c: string }

/** Funken und Steinsplitter auf einer Zeichenfläche über der Bühne. */
function useParticles({ key, glow, chip }: ReturnType<typeof look>) {
  const ref = useRef<HTMLCanvasElement>(null)
  /** Bühne des Blocks, falls die Zeichenfläche nicht direkt darin liegt */
  const stage = useRef<HTMLDivElement>(null)
  const parts = useRef<Part[]>([])
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  /** `loot` = Erzbilder, die statt Steinsplittern herausfliegen */
  const burst = (n: number, speed: number, shards: number, at = { x: 0.5, y: 0.5 }, loot?: string[]) => {
    const cv = ref.current
    if (!cv) return
    const d = Math.min(2, window.devicePixelRatio || 1)
    cv.width = Math.round(cv.clientWidth * d)
    cv.height = Math.round(cv.clientHeight * d)
    const g = cv.getContext('2d')
    if (!g) return
    // Immer die ganze Fläche löschen, auch wenn sich ihre Größe auf der Seite inzwischen geändert hat
    const wipe = () => {
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, cv.width, cv.height)
      g.setTransform(d, 0, 0, d, 0, 0)
    }
    const area = cv.getBoundingClientRect()
    const box = (stage.current ?? cv.parentElement ?? cv).getBoundingClientRect()
    const x = box.left - area.left + box.width * at.x, y = box.top - area.top + box.height * at.y
    const images = (loot?.length ? loot : [0, 1].map((v) => shardImg(key, v))).map((src) => Object.assign(new Image(), { src }))
    for (let i = 0; i < n + shards; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.25 + Math.random())
      const shard = i >= n
      parts.current.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.35, life: 0, max: (loot ? 0.8 : 0.5) + Math.random() * (shard ? 1.1 : 0.6),
        s: shard ? (loot ? 14 : 0) + 16 + Math.random() * (speed > 400 ? 46 : 22) : 1.5 + Math.random() * 3, r: Math.random() * 7, vr: (Math.random() - 0.5) * 12,
        img: shard ? images[i % images.length] : undefined, c: ['#ffffff', glow, glow, chip][i % 4],
      })
    }
    cancelAnimationFrame(frame.current)
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.034, (now - last) / 1000)
      last = now
      wipe()
      parts.current = parts.current.filter((p) => (p.life += dt) < p.max)
      for (const p of parts.current) {
        const k = 1 - p.life / p.max
        p.vy += 820 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.r += p.vr * dt
        g.globalAlpha = Math.min(1, k * 2)
        if (p.img) {
          g.globalCompositeOperation = 'source-over'
          g.save()
          g.translate(p.x, p.y)
          g.rotate(p.r)
          if (p.img.complete) g.drawImage(p.img, -p.s / 2, -p.s / 2, p.s, p.s)
          g.restore()
        } else {
          g.globalCompositeOperation = 'lighter'
          g.strokeStyle = p.c
          g.lineWidth = p.s * k
          g.lineCap = 'round'
          g.beginPath()
          g.moveTo(p.x, p.y)
          g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035)
          g.stroke()
        }
      }
      if (parts.current.length) frame.current = requestAnimationFrame(step)
      else {
        g.globalAlpha = 1
        wipe()
      }
    }
    frame.current = requestAnimationFrame(step)
  }
  return { ref, stage, burst }
}

function HealthBar({ hits }: { hits: number }) {
  return (
    <div className="block-hp" role="progressbar" aria-label="Härte des Blocks" aria-valuemin={0} aria-valuemax={BLOCK.hits} aria-valuenow={BLOCK.hits - hits}>
      <i style={{ transform: `scaleX(${1 - hits / BLOCK.hits})` }} />
    </div>
  )
}

/** Der Block in der Mine. Antippen wackelt nur, getroffen wird er beim Training. */
export function BlockCard({ tier, hits, broken, reduce }: { tier: number; hits: number; broken: number; reduce: boolean }) {
  const [poke, setPoke] = useState(0)
  const warden = isWarden(broken)
  const skin = look(tier, warden)
  const { ref, burst } = useParticles(skin)
  const left = BLOCK.hits - hits
  const until = BLOCK.wardenEvery - ((broken + 1) % BLOCK.wardenEvery || BLOCK.wardenEvery)
  const what = warden ? 'Wächterblock' : 'Riesenblock'
  return (
    <section className={`card block-card ${warden ? 'warden' : ''}`} aria-label={what} style={{ '--glow': skin.glow } as CSSProperties}>
      <div className="card-row"><span className="eyebrow">{what}</span><span className="muted">{broken === 0 ? `Dein erster: ${ORES[tier].name}` : `${broken} zerbrochen`}</span></div>
      <button type="button" className="block-stage" aria-label={warden ? `Wächterblock, noch ${left} Sätze` : `Riesenblock aus ${ORES[tier].name}, noch ${left} Sätze`} onClick={() => { setPoke((p) => p + 1); if (!reduce) burst(14, 220, 3) }}>
        <img key={poke} className={poke && !reduce ? 'poke' : ''} src={stageImg(skin.key, blockStage(hits))} alt="" />
        <canvas ref={ref} />
      </button>
      <HealthBar hits={hits} />
      <p className="muted">Noch <b>{left}</b> {left === 1 ? 'Satz' : 'Sätze'} bis er zerbricht. Dann gibt es eine Extra-Ladung Erz{warden ? <> und eine <b>Silberkiste mit Schatz</b></> : ''}.</p>
      {!warden && <p className="muted block-until">{until === 1 ? 'Danach kommt ein Wächterblock' : `Wächterblock in ${until} Blöcken`}</p>}
    </section>
  )
}

/** Kleiner Block, der beim Training immer zu sehen ist. Jeder Satz (`strike`) lässt ihn lautlos weiter reißen, das Erz kommt erst nach der Übung. */
export function BlockStrip({ tier, hits, paused, pick, strike, warden }: { tier: number; hits: number; paused: boolean; pick: number; strike: number; warden: boolean }) {
  const left = BLOCK.hits - hits
  const stage = blockStage(hits)
  /** Der nächste Riss wächst mit jedem Satz ein Stück */
  const crack = stage < 3 ? (hits / BLOCK.hits) * 4 - stage : 0
  const skin = look(tier, warden)
  // Bilder vorab laden, damit der erste Schlag nicht hinterherhinkt
  useEffect(() => {
    for (const src of [0, 1, 2, 3].map((n) => stageImg(skin.key, n)).concat(shardImg(skin.key, 0), shardImg(skin.key, 1), pickImg(pick))) new Image().src = src
  }, [skin.key, pick])
  return (
    <div className="block-strip" style={{ '--glow': skin.glow } as CSSProperties}>
      <span className="strip-block">
        <img key={`b${strike}`} className={strike ? 'struck' : ''} src={stageImg(skin.key, stage)} alt="" />
        {crack > 0 && <img key={`c${strike}`} className={`strip-crack ${strike ? 'struck' : ''}`} style={{ opacity: crack }} src={stageImg(skin.key, stage + 1)} alt="" />}
      </span>
      <div>
        <span>{paused ? 'Riesenblock pausiert: mehr als dein Wochenplan' : <>{warden ? 'Wächterblock' : 'Riesenblock'}: {left > 0 ? <>noch <b>{left}</b> {left === 1 ? 'Satz' : 'Sätze'}</> : <b>bricht nach dieser Übung</b>}</>}</span>
        <HealthBar hits={hits} />
      </div>
    </div>
  )
}

/** Millisekunden vom Start bis zum Aufschlag, passt zu block-swing im CSS */
const IMPACT = 430
/** Abstand zwischen zwei Hieben */
const BEAT = 620

export interface BlockHitData {
  id: number
  tier: number
  /** Schläge im Block vor und nach der Übung */
  before: number
  after: number
  broke: boolean
  warden: boolean
  /** Material der Spitzhacke (0 Holz bis 5 Drachenglas) */
  pick: number
  /** So oft holt die Hacke aus: einmal je Satz */
  swings: number
  title?: string
  /** Gesammeltes Erz der Übung samt Zugabe, das wertvollste zuerst */
  loot: { id: string; name: string; count: number; value: number }[]
  lines: string[]
}

/** Zählt in `ms` von 0 bis zum Wert hoch */
function CountUp({ value, ms }: { value: number; ms: number }) {
  const [p, setP] = useState(ms ? 0 : 1)
  useEffect(() => {
    if (!ms) return
    const from = performance.now()
    let raf = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, Math.max(0, (now - from) / ms))
      setP(1 - (1 - t) ** 3)
      if (t < 1) raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  }, [ms])
  return <>{formatMoney(p < 1 ? Math.round(value * p) : value)}</>
}

/** Früher tippen zählt nicht, sonst schließt ein Doppeltipp auf „Satz fertig“ die Ausbeute */
const TAP_AFTER = 900

/** Nach der Übung: ein Hieb je Satz, dann fliegt alles gesammelte Erz aus dem Block. Verschwindet von selbst oder beim Antippen. */
export function BlockHit({ data, reduce, sound, onDone }: { data: BlockHitData; reduce: boolean; sound: boolean; onDone: () => void }) {
  const { tier, before, after, broke } = data
  const skin = look(tier, data.warden)
  const swings = Math.max(1, data.swings)
  const steps = strikeSteps(before, after, swings)
  const [phase, setPhase] = useState<'swing' | 'hit' | 'broken'>(reduce ? (broke ? 'broken' : 'hit') : 'swing')
  const [k, setK] = useState(reduce ? swings - 1 : 0)
  /** Aufschlag des letzten Hiebs */
  const last = IMPACT + (swings - 1) * BEAT
  /** Moment, in dem das Erz herausfliegt */
  const lootAt = last + (broke ? 1000 : 420)
  const total = (reduce ? 0 : lootAt) + 3600
  const [open, setOpen] = useState(reduce)
  const from = useRef(0)
  const { ref, stage, burst } = useParticles(skin)
  useEffect(() => warm(sound, ['strike', 'shatter', 'loot']), [sound])
  const done = useRef(onDone)
  done.current = onDone

  useEffect(() => {
    const timers: number[] = []
    const at = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms))
    // Ton genau beim Aufschlag, nicht beim Tippen
    const strike = () => {
      mineSound(sound, 'strike', { rate: 0.93 + Math.random() * 0.14 })
    }
    const loot = () => {
      mineSound(sound, 'loot')
      if (data.title) mineSound(sound, 'vein', { volume: 0.8 })
    }
    from.current = performance.now()
    if (reduce) {
      strike()
      loot()
      if (broke) mineSound(sound, 'shatter')
    } else {
      for (let i = 0; i < swings; i++) {
        if (i) at(i * BEAT, () => { setK(i); setPhase('swing') })
        at(IMPACT + i * BEAT, () => { setPhase('hit'); strike(); burst(40, 380, 7, HIT) })
      }
      if (broke) at(last + 750, () => { setPhase('broken'); burst(150, 640, 32); mineSound(sound, 'shatter') })
    }
    if (!reduce) {
      at(lootAt, () => { setOpen(true); loot() })
      // Einen Moment später, dann steht der Block schon an seinem neuen Platz
      at(lootAt + 60, () => burst(50, 460, 26, { x: 0.5, y: 0.45 }, data.loot.map((l) => oreImage(l.id))))
    }
    at(total, () => done.current())
    return () => timers.forEach(clearTimeout)
    // Ein Schlag läuft genau einmal ab
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.id])

  const hits = phase === 'swing' ? (k ? steps[k - 1] : before) : steps[k]
  return (
    <div className={`block-hit ${phase} ${broke && k === swings - 1 ? 'breaking' : ''} ${open ? 'open' : ''}`} role="status" onClick={() => { if (performance.now() - from.current > TAP_AFTER) done.current() }} style={{ '--glow': skin.glow, animationDuration: `${total}ms` } as CSSProperties}>
      <strong className="block-title">{phase === 'broken' ? (data.warden ? 'Wächter besiegt!' : 'Block zerbrochen!') : open ? data.title ?? 'Deine Ausbeute' : data.warden ? 'Wächterblock' : ''}</strong>
      <div className="block-stage" ref={stage}>
        <img className="block-body" src={stageImg(skin.key, blockStage(hits))} alt="" />
        <span className="block-flare" />
        <img key={k} className="block-pick" src={pickImg(data.pick)} alt="" />
      </div>
      <canvas ref={ref} />
      {!open && phase !== 'broken' && <HealthBar hits={hits} />}
      {open && (
        <div className="loot">
          <div className="loot-ores">
            {data.loot.slice(0, 4).map((l, i) => (
              <span key={l.id} style={{ '--i': i } as CSSProperties}><OreIcon id={l.id} size={data.loot.length > 3 ? 62 : 76} /><b className="num">+{formatMoney(l.count)}</b><small>{l.name}</small></span>
            ))}
          </div>
          <div className="loot-value"><CoinIcon size={30} /><b className="num"><CountUp value={data.loot.reduce((a, l) => a + l.value, 0)} ms={reduce ? 0 : 900} /></b></div>
          <div className="loot-lines">{data.lines.map((l) => <span key={l}>{l}</span>)}</div>
        </div>
      )}
    </div>
  )
}
